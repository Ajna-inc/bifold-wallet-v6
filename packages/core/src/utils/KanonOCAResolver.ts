import { Agent } from '@credo-ts/core'
import {
  DefaultOCABundleResolver,
  OCABundle,
  OCABundleResolveAllParams,
  OCABundleResolverOptions,
  Identifiers,
  CredentialOverlay,
} from '@bifold/oca/build/legacy'
import { BrandingOverlay } from '@bifold/oca'

export interface KanonOCABundleResolverOptions extends OCABundleResolverOptions {
  /** ESSI backend base URL for HTTP overlay fallback (e.g. "https://api.essi.studio") */
  essiBackendUrl?: string
}

/**
 * Custom OCA Bundle Resolver that extends DefaultOCABundleResolver
 * to support fetching OCA overlays from Kanon credential definitions.
 *
 * When a credential definition ID is not found in the local bundle,
 * it attempts to fetch the overlay from the credential definition metadata.
 */
export class KanonOCABundleResolver extends DefaultOCABundleResolver {
  private agent: Agent | null = null
  private cachedOverlays: Map<string, OCABundle> = new Map()
  // Cache failed lookups to avoid infinite retry loops for old/orphaned cred defs
  private failedLookups: Set<string> = new Set()
  private essiBackendUrl: string | undefined

  constructor(bundle?: Record<string, unknown>, options?: KanonOCABundleResolverOptions) {
    super(bundle as any, options)
    this.essiBackendUrl = options?.essiBackendUrl
  }

  /**
   * Set the agent instance for fetching credential definitions
   */
  public setAgent(agent: Agent) {
    this.agent = agent
  }

  /**
   * Resolve OCA bundle - first tries local bundle, then fetches from Kanon if not found
   */
  public async resolve(params: { identifiers: Identifiers; language?: string }): Promise<OCABundle | undefined> {
    const credDefId = params.identifiers.credentialDefinitionId
    console.info('[KanonOCAResolver] resolve', { credDefId })

    // First try the default resolver (local bundles)
    const localBundle = await super.resolve(params)
    if (localBundle) {
      return localBundle
    }

    // Check cache
    if (credDefId && this.cachedOverlays.has(credDefId)) {
      return this.cachedOverlays.get(credDefId)
    }

    // Try to fetch from Kanon credential definition
    if (credDefId && this.agent) {
      try {
        const kanonBundle = await this.fetchKanonOCA(credDefId, params.language)
        if (kanonBundle) {
          this.cachedOverlays.set(credDefId, kanonBundle)
          return kanonBundle
        }
      } catch (error) {
        // Silently fail - credential will use default overlay
      }
    }

    return undefined
  }

  /**
   * Fetch OCA overlay from Kanon credential definition metadata
   */
  private async fetchKanonOCA(credDefId: string, language?: string): Promise<OCABundle | undefined> {
    if (!this.agent) {
      console.info('[KanonOCAResolver] No agent available for ledger fetch', { credDefId })
      return undefined
    }

    // Step 1: try old chain via agent.modules.anoncreds (works for pre-migration creds)
    let chainOverlay: any = undefined
    try {
      console.info('[KanonOCAResolver] getCredentialDefinition start', { credDefId })
      const timeoutMs = 8000
      const result = await Promise.race([
        this.agent.modules.anoncreds.getCredentialDefinition(credDefId),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`getCredentialDefinition timeout after ${timeoutMs}ms`)), timeoutMs)
        ),
      ])

      const raw = result as any
      const normalizeRaw = (input: any): any => {
        if (!Array.isArray(input)) return input
        for (const item of input) {
          if (typeof item === 'string' && item.includes('"overlay"')) {
            try { return JSON.parse(item) } catch { /* ignore */ }
          }
        }
        return input
      }
      const normalizedRaw = normalizeRaw(raw)
      const credDef = normalizedRaw?.credentialDefinition ?? normalizedRaw?.data ?? normalizedRaw

      chainOverlay =
        normalizedRaw?.credentialDefinitionMetadata?.overlay ||
        normalizedRaw?.credentialDefinition?.overlay ||
        normalizedRaw?.credentialDefinition?.data?.overlay ||
        normalizedRaw?.credentialDefinition?.value?.overlay ||
        normalizedRaw?.overlay ||
        normalizedRaw?.data?.overlay ||
        credDef?.overlay ||
        (credDef as any)?.data?.overlay ||
        credDef?.value?.overlay ||
        (credDef as any)?.data?.value?.overlay
    } catch {
      console.info('[KanonOCAResolver] Old-chain getCredentialDefinition failed (expected for new creds)', { credDefId })
    }

    if (chainOverlay) {
      console.info('[KanonOCAResolver] Overlay found via old chain', { credDefId })
      return this.convertKanonOverlayToOCABundle(chainOverlay, credDefId, language)
    }

    try {
      // Step 2: ESSI backend HTTP API (for creds issued by @ajna-inc/kanon backend)
      if (this.essiBackendUrl) {
        const url = `${this.essiBackendUrl}/api/credential-definitions/overlay?id=${encodeURIComponent(credDefId)}`
        console.info('[KanonOCAResolver] Trying ESSI backend overlay fetch', { url })
        const response = await fetch(url)
        if (response.ok) {
          const json = await response.json()
          if (json?.overlay) {
            let overlay = json.overlay

            // If overlay is a URL string or has a url property, fetch the actual OCA bundle
            const overlayUrl = typeof overlay === 'string' && overlay.startsWith('http')
              ? overlay
              : typeof overlay?.url === 'string' && overlay.url.startsWith('http')
                ? overlay.url
                : null

            if (overlayUrl) {
              console.info('[KanonOCAResolver] Overlay is a URL, fetching OCA bundle', { overlayUrl })
              try {
                const bundleResponse = await fetch(overlayUrl)
                if (bundleResponse.ok) {
                  overlay = await bundleResponse.json()
                  console.info('[KanonOCAResolver] OCA bundle fetched from URL', { overlayUrl })
                }
              } catch (urlError) {
                console.info('[KanonOCAResolver] Failed to fetch OCA bundle from URL', { overlayUrl, urlError })
              }
            }

            console.info('[KanonOCAResolver] Overlay found via ESSI backend', { credDefId })

            // If it's already a full OCA bundle (has capture_base + overlays array), use it directly
            if (overlay?.capture_base && Array.isArray(overlay?.overlays)) {
              return overlay as OCABundle
            }

            return this.convertKanonOverlayToOCABundle(overlay, credDefId, language)
          }
        }
      }

      console.info('[KanonOCAResolver] No overlay found via any source', { credDefId })
      return undefined
    } catch (error) {
      console.info('[KanonOCAResolver] Unexpected error in overlay fallback chain', { credDefId, error })
      return undefined
    }

  }


  /**
   * Convert Kanon overlay format to OCA bundle format
   * Handles both snake_case (from server) and camelCase formats
   */
  private convertKanonOverlayToOCABundle(
    overlay: KanonOverlay,
    credDefId: string,
    language?: string
  ): OCABundle {
    const lang = language || 'en'
    const branding = overlay.branding as any

    // Build capture base
    const captureBase = {
      type: 'spec/capture_base/1.0',
      digest: credDefId,
      classification: overlay.classification || '',
      attributes: overlay.attributes || {},
      flagged_attributes: overlay.flaggedAttributes || [],
    }

    // Build overlays array
    const overlays: any[] = []

    // Meta overlay - handle both snake_case and camelCase
    if (overlay.meta) {
      const meta = overlay.meta as any
      overlays.push({
        type: 'spec/overlays/meta/1.0',
        capture_base: credDefId,
        language: lang,
        name: meta.name || '',
        description: meta.description || '',
        issuer: meta.issuer || '',
        issuer_description: meta.issuer_description || meta.issuerDescription || '',
        issuer_url: meta.issuer_url || meta.issuerUrl || '',
        credential_help_text: meta.credential_help_text || meta.credentialHelpText || '',
        credential_support_url: meta.credential_support_url || meta.credentialSupportUrl || '',
      })
    }

    // Label overlay
    if (overlay.labels) {
      overlays.push({
        type: 'spec/overlays/label/1.0',
        capture_base: credDefId,
        language: lang,
        attribute_labels: overlay.labels,
      })
    }

    // Branding overlay - handle both snake_case and camelCase from server
    if (branding) {
      overlays.push({
        type: 'aries/overlays/branding/0.1',
        capture_base: credDefId,
        language: lang,
        logo: branding.logo || '',
        background_color: branding.background_color || branding.backgroundColor || '#FFFFFF',
        background_image: branding.background_image || branding.backgroundImage || '',
        background_image_slice: branding.background_image_slice || branding.backgroundImageSlice || '',
        primary_background_color: branding.primary_background_color || branding.primaryBackgroundColor || '',
        secondary_background_color: branding.secondary_background_color || branding.secondaryBackgroundColor || '',
        primary_attribute: branding.primary_attribute || branding.primaryAttribute || '',
        secondary_attribute: branding.secondary_attribute || branding.secondaryAttribute || '',
        tertiary_attribute: branding.tertiary_attribute || branding.tertiaryAttribute || '',
        quaternary_attribute: branding.quaternary_attribute || branding.quaternaryAttribute || '',
        quinary_attribute: branding.quinary_attribute || branding.quinaryAttribute || '',
        svg_template_url: branding.svg_template_url || branding.svgTemplateUrl || '',
        svg_bindings: branding.svg_bindings || branding.svgBindings || {},
        header: branding.header || { color: '#000000' },
        footer: branding.footer || { color: '#000000' },
      })
    }

    return {
      captureBase,
      overlays,
    } as unknown as OCABundle
  }



  /**
   * Override resolveAllBundles to use our custom resolve for Kanon bundles
   */
  public async resolveAllBundles(params: OCABundleResolveAllParams): Promise<CredentialOverlay<BrandingOverlay>> {
    const credDefId = params.identifiers.credentialDefinitionId
    console.info('[KanonOCAResolver] resolveAllBundles', { credDefId })

    // First try the default resolver (local bundles) - use parent's resolveAllBundles
    // which knows how to process local bundles correctly
    const localBundle = await super.resolve({
      identifiers: params.identifiers,
      language: params.language,
    })
    if (localBundle) {
      // Use parent's resolveAllBundles for local bundles
      return super.resolveAllBundles(params) as Promise<CredentialOverlay<BrandingOverlay>>
    }

    // Check cache for Kanon bundles
    if (credDefId && this.cachedOverlays.has(credDefId)) {
      const cachedBundle = this.cachedOverlays.get(credDefId)!
      return this.processBundle(cachedBundle, params)
    }

    // Try to fetch from Kanon credential definition
    if (credDefId && this.agent) {
      try {
        console.info('[KanonOCAResolver] Fetching overlay from ledger', { credDefId })
        const kanonBundle = await this.fetchKanonOCA(credDefId, params.language)
        if (kanonBundle) {
          this.cachedOverlays.set(credDefId, kanonBundle)
          return this.processBundle(kanonBundle, params)
        }
      } catch (error) {
        // Silently fail - credential will use default overlay
      }
    }

    // Fall back to default behavior
    return super.resolveAllBundles(params) as Promise<CredentialOverlay<BrandingOverlay>>
  }

  /**
   * Process a bundle into CredentialOverlay format
   */
  public processBundle(bundle: OCABundle, params: OCABundleResolveAllParams): CredentialOverlay<BrandingOverlay> {
    const credDefId = params.identifiers.credentialDefinitionId || ''
    const lang = params.language || 'en'

    const bundleAny = bundle as any
    const metaOverlay = bundleAny.overlays?.find(
      (o: any) => o.type === 'spec/overlays/meta/1.0' && o.language === lang
    ) as any

    const labelOverlay = bundleAny.overlays?.find(
      (o: any) => o.type === 'spec/overlays/label/1.0' && o.language === lang
    ) as any

    const rawBrandingOverlay = bundleAny.overlays?.find(
      (o: any) => o.type === 'aries/overlays/branding/0.1'
    ) as any

    // BrandingOverlay is a class with private WeakMap fields — a plain object cast
    // doesn't work because the getters read from those private fields, not own properties.
    // Normalize camelCase → snake_case (what the constructor reads), then instantiate properly.
    const normalizedBranding = rawBrandingOverlay ? {
      type: rawBrandingOverlay.type,
      capture_base: rawBrandingOverlay.capture_base || credDefId,
      digest: rawBrandingOverlay.digest || '',
      logo: rawBrandingOverlay.logo,
      background_image: rawBrandingOverlay.background_image || rawBrandingOverlay.backgroundImage,
      background_image_slice: rawBrandingOverlay.background_image_slice || rawBrandingOverlay.backgroundImageSlice,
      primary_background_color: rawBrandingOverlay.primary_background_color || rawBrandingOverlay.primaryBackgroundColor,
      secondary_background_color: rawBrandingOverlay.secondary_background_color || rawBrandingOverlay.secondaryBackgroundColor,
      primary_attribute: rawBrandingOverlay.primary_attribute || rawBrandingOverlay.primaryAttribute,
      secondary_attribute: rawBrandingOverlay.secondary_attribute || rawBrandingOverlay.secondaryAttribute,
      tertiary_attribute: rawBrandingOverlay.tertiary_attribute || rawBrandingOverlay.tertiaryAttribute,
      quaternary_attribute: rawBrandingOverlay.quaternary_attribute || rawBrandingOverlay.quaternaryAttribute,
      quinary_attribute: rawBrandingOverlay.quinary_attribute || rawBrandingOverlay.quinaryAttribute,
      issued_date_attribute: rawBrandingOverlay.issued_date_attribute || rawBrandingOverlay.issuedDateAttribute,
      expiry_date_attribute: rawBrandingOverlay.expiry_date_attribute || rawBrandingOverlay.expiryDateAttribute,
    } : null

    const brandingOverlay = normalizedBranding ? new BrandingOverlay(credDefId, normalizedBranding) : undefined

    // Attach SVG template fields as extra properties — useSvgTemplate reads them via `as any`
    // BrandingOverlay constructor doesn't know about these fields, so we bolt them on after.
    if (brandingOverlay && rawBrandingOverlay) {
      const svgUrl = rawBrandingOverlay.svg_template_url || rawBrandingOverlay.svgTemplateUrl
      const svgBindings = rawBrandingOverlay.svg_bindings || rawBrandingOverlay.svgBindings
      if (svgUrl) (brandingOverlay as any).svg_template_url = svgUrl
      if (svgBindings) (brandingOverlay as any).svg_bindings = svgBindings
    }

    console.info('[KanonOCAResolver] processBundle branding', {
      raw: rawBrandingOverlay,
      normalized: normalizedBranding,
      primary: brandingOverlay?.primaryBackgroundColor,
      secondary: brandingOverlay?.secondaryBackgroundColor,
      logo: brandingOverlay?.logo,
      svgTemplateUrl: (brandingOverlay as any)?.svg_template_url,
    })

    // Build presentation fields with labels
    const presentationFields = params.attributes?.map((attr) => {
      const label = labelOverlay?.attribute_labels?.[attr.name || ''] || attr.name
      return {
        ...attr,
        label,
      }
    })

    return {
      bundle,
      presentationFields,
      metaOverlay: metaOverlay ? {
        name: metaOverlay.name,
        description: metaOverlay.description,
        issuer: metaOverlay.issuer,
        issuerDescription: metaOverlay.issuer_description,
        credentialHelpText: metaOverlay.credential_help_text,
        credentialSupportUrl: metaOverlay.credential_support_url,
      } : undefined,
      brandingOverlay,
    } as CredentialOverlay<BrandingOverlay>
  }
}

/**
 * Kanon overlay format as stored in credential definition
 */
interface KanonOverlay {
  classification?: string
  attributes?: Record<string, string>
  flaggedAttributes?: string[]
  meta?: {
    name?: string
    description?: string
    issuer?: string
    issuerDescription?: string
    issuerUrl?: string
    credentialHelpText?: string
    credentialSupportUrl?: string
  }
  labels?: Record<string, string>
  branding?: {
    logo?: string
    backgroundColor?: string
    backgroundImage?: string
    backgroundImageSlice?: string
    primaryBackgroundColor?: string
    secondaryBackgroundColor?: string
    primaryAttribute?: string
    secondaryAttribute?: string
    header?: { color: string }
    footer?: { color: string }
  }
}
