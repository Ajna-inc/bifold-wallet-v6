import { DidCommCredentialExchangeRecord as CredentialExchangeRecord } from '@credo-ts/didcomm'
import { BrandingOverlay } from '@bifold/oca'
import { Attribute, BrandingOverlayType, CredentialOverlay, Field, Predicate } from '@bifold/oca/build/legacy'
import { useNavigation } from '@react-navigation/native'
import startCase from 'lodash.startcase'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FlatList, Image, ImageBackground, Linking, View, ViewStyle, TouchableOpacity, ColorValue } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import Icon from 'react-native-vector-icons/MaterialIcons'
import { StyleSheet } from 'react-native'
import { TOKENS, useServices } from '../../container-api'
import { useTheme } from '../../contexts/theme'
import { GenericFn } from '../../types/fn'
import {
  credentialTextColor,
  getCredentialIdentifiers,
  toImageSource,
  getEffectiveCredentialName,
} from '../../utils/credential'
import {
  formatIfDate,
  useCredentialConnectionLabel,
  isDataUrl,
  pTypeToText,
  // getSecondaryBackgroundColor,
} from '../../utils/helpers'
import { shadeIsLightOrDark, Shade } from '../../utils/luminance'
import { testIdWithKey } from '../../utils/testable'

import CardWatermark from './CardWatermark'
import CredentialActionFooter from './CredentialCard11ActionFooter'
import CredentialCard11Logo from './CredentialCard11Logo'
import useCredentialCardStyles from '../../hooks/credential-card-styles'
import CredentialIssuerBody from './CredentialCard11Issuer'
import { ThemedText } from '../texts/ThemedText'
import { CredentialErrors } from '../../types/credentials'

const revokedStyles = StyleSheet.create({
  scrim: {
    backgroundColor: 'rgba(110,110,110,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrimLabel: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
})

interface CredentialCard11Props {
  credential?: CredentialExchangeRecord
  onPress?: GenericFn
  style?: ViewStyle
  displayItems?: (Attribute | Predicate)[]
  elevated?: boolean
  credName?: string
  credDefId?: string
  schemaId?: string
  proof?: boolean
  credentialErrors: CredentialErrors[]
  hasAltCredentials?: boolean
  handleAltCredChange?: () => void
  brandingOverlay?: CredentialOverlay<BrandingOverlay>
  hideSlice?: boolean
  extraOverlayParameter?: Attribute | undefined
  brandingOverlayType?: BrandingOverlayType
}

/*
  A card is defined as a nx8 (height/rows x width/columns) grid.
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
  | 2 |   |   |   |   |   |   |   |
  | 3 |   |   |   |   |   |   |   |
  | 4 |   |   |   |   |   |   |   |
  ...

  The card width is the full screen width.

  Secondary Body (1):
  Primary Body   (2): Small Logo (1x1) -> L (shifted left by 50%)
                      Issuer Name (1x6)
                      Credential Name (1x6)
                      Primary Attribute 1 (1x6)
                      Primary Attribute 2 (1x6)
  Status         (3): Icon (1x1) -> S

   (1)            (2)           (3)
  | L | Issuer Name            | S |
  |   | Credential Name        |   |
  |   |                        |   |
  |   | Primary Attribute 1    |   |
  |   | Primary Attribute 2    |   |
  ...

  Note: The small logo MUST be provided as 1x1 (height/width) ratio.
 */

const CredentialCard11: React.FC<CredentialCard11Props> = ({
  credential,
  style = {},
  displayItems,
  onPress = undefined,
  elevated = false,
  credName,
  credDefId,
  schemaId,
  proof,
  hasAltCredentials,
  credentialErrors = [],
  handleAltCredChange,
  brandingOverlay,
  hideSlice = false,
  extraOverlayParameter,
  brandingOverlayType = BrandingOverlayType.Branding10,
}) => {
  const [dimensions, setDimensions] = useState({ cardWidth: 0, cardHeight: 0 })
  const { i18n, t } = useTranslation()
  const { ColorPalette, ListItems } = useTheme()
  const [flaggedAttributes, setFlaggedAttributes] = useState<string[]>()
  const [allPI, setAllPI] = useState<boolean>()
  const credentialConnectionLabel = useCredentialConnectionLabel(credential)
  const [bundleResolver, credHelpActionOverrides] = useServices([
    TOKENS.UTIL_OCA_RESOLVER,
    TOKENS.CRED_HELP_ACTION_OVERRIDES,
  ])
  const gradientId = useMemo(() => `credential-gradient-${Math.random().toString(36).slice(2)}`, [])
  const isBranding11 = brandingOverlayType === BrandingOverlayType.Branding11
  const [helpAction, setHelpAction] = useState<GenericFn>()
  const [overlay, setOverlay] = useState<CredentialOverlay<BrandingOverlay>>({})
  const { styles, borderRadius, logoHeight } = useCredentialCardStyles(overlay, brandingOverlayType, proof)
  const attributeFormats: Record<string, string | undefined> = useMemo(() => {
    return (overlay.bundle as any)?.bundle.attributes
      .map((attr: any) => {
        return { name: attr.name, format: attr.format }
      })
      .reduce((prev: { [key: string]: string }, curr: { name: string; format?: string }) => {
        return { ...prev, [curr.name]: curr.format }
      }, {})
  }, [overlay])

  const logoText = useMemo(() => {
    if (isBranding11) {
      return overlay.metaOverlay?.issuer && overlay.metaOverlay?.issuer !== 'Unknown Contact'
        ? overlay.metaOverlay?.issuer
        : t('Contacts.UnknownContact')
    }
    return overlay.metaOverlay?.name ?? overlay.metaOverlay?.issuer ?? 'C'
  }, [overlay, isBranding11, t])

  const cardData: Field[] = useMemo(() => {
    const fields: Field[] = []

    const primary = overlay.presentationFields?.find(
      f => f.name === overlay.brandingOverlay?.primaryAttribute
    )

    const secondary = overlay.presentationFields?.find(
      f => f.name === overlay.brandingOverlay?.secondaryAttribute
    )

    primary && fields.push(primary)
    secondary && fields.push(secondary)

    return displayItems ?? fields
  }, [overlay, displayItems])

  const navigation = useNavigation()

  const fontColorWithHighContrast = () => {
    if (proof && brandingOverlayType === BrandingOverlayType.Branding10) {
      return ColorPalette.grayscale.mediumGrey
    }

    const c = overlay.brandingOverlay?.primaryBackgroundColor ?? ColorPalette.grayscale.lightGrey
    const shade = shadeIsLightOrDark(c)
    return shade == Shade.Light ? ColorPalette.grayscale.darkGrey : ColorPalette.grayscale.lightGrey
  }

  const parseAttribute = useCallback(
    (item: Attribute & Predicate) => {
      let parsedItem = item
      if (item && item.pValue != null) {
        parsedItem = pTypeToText(item, t, overlay.bundle?.captureBase.attributes) as Attribute & Predicate
      }
      const parsedValue = formatIfDate(
        attributeFormats?.[item.name ?? ''],
        parsedItem?.value ?? parsedItem?.pValue ?? null
      )
      return {
        label: item.label ?? item.name ?? '',
        value: item.value !== undefined && item.value != null ? parsedValue : `${parsedItem?.pType} ${parsedValue}`,
      }
    },
    [t, overlay, attributeFormats]
  )

  useEffect(() => {
    setAllPI(
      credential &&
        cardData.every((item) => {
          if (item === undefined) {
            return true
          } else if (item instanceof Attribute) {
            const { label } = parseAttribute(item as Attribute & Predicate)
            return flaggedAttributes?.includes(label)
          } else {
            // Predicates are not PII
            return false
          }
        })
    )
  }, [credential, cardData, parseAttribute, flaggedAttributes])

  useEffect(() => {
    if (brandingOverlay) {
      setOverlay({
        ...(brandingOverlay as CredentialOverlay<BrandingOverlay>),
        brandingOverlay: normalizeBrandingOverlay(brandingOverlay?.brandingOverlay),
      })
      return
    }

    const params = {
      identifiers: credential ? getCredentialIdentifiers(credential) : { schemaId, credentialDefinitionId: credDefId },
      attributes: proof ? [] : credential?.credentialAttributes,
      meta: {
        credName,
        credConnectionId: credential?.connectionId,
        alias: credentialConnectionLabel,
      },
      language: i18n.language,
    }
    bundleResolver.resolveAllBundles(params).then((bundle: any) => {
      if (proof) {
        setFlaggedAttributes((bundle as any).bundle.bundle.flaggedAttributes.map((attr: any) => attr.name))
        const issuerUrl =
          (bundle as any).bundle.bundle.metadata.issuerUrl[params.language] ??
          Object.values((bundle as any).bundle.bundle.metadata.issuerUrl)?.[0]

        // Check if there is a help action override for this credential
        const override = credHelpActionOverrides?.find(
          (override) =>
            (credDefId && override.credDefIds.includes(credDefId)) ||
            (schemaId && override.schemaIds.includes(schemaId))
        )
        if (override) {
          setHelpAction(() => () => {
            override.action(navigation)
          })
        } else if (issuerUrl) {
          setHelpAction(() => () => {
            Linking.openURL(issuerUrl)
          })
        }
      }

      setOverlay((o) => ({
        ...o,
        ...bundle,
        brandingOverlay: bundle.brandingOverlay,
        // Apply effective name
        ...(bundle.metaOverlay && {
          metaOverlay: {
            ...bundle.metaOverlay,
            name: credential
              ? getEffectiveCredentialName(credential, bundle.metaOverlay?.name)
              : bundle.metaOverlay?.name,
          },
        }),
      }))
    })
  }, [
    credential,
    schemaId,
    credDefId,
    credName,
    credentialConnectionLabel,
    i18n.language,
    bundleResolver,
    proof,
    credHelpActionOverrides,
    navigation,
    brandingOverlay,
  ])

  const AttributeLabel: React.FC<{ label: string }> = ({ label }) => {
    const ylabel = overlay.bundle?.labelOverlay?.attributeLabels[label] ?? startCase(label)
    return (
      <ThemedText
        variant="labelSubtitle"
        style={[
          styles.textContainer,
          {
            lineHeight: 19,
            opacity: 0.8,
          },
        ]}
        testID={testIdWithKey('AttributeName')}
      >
        {ylabel}
      </ThemedText>
    )
  }

  const AttributeErrorLabel: React.FC<{ errorMessage: string }> = ({ errorMessage }) => {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Icon
          testID={testIdWithKey('AttributeErrorIcon')}
          style={{ paddingTop: 2, paddingHorizontal: 2 }}
          name="close"
          color={ListItems.proofError.color}
          size={ListItems.recordAttributeText.fontSize}
        />
        <ThemedText
          variant="labelSubtitle"
          testID={testIdWithKey('AttributeErrorText')}
          style={[
            styles.textContainer,
            {
              lineHeight: 19,
              opacity: 0.8,
              color: ListItems.proofError.color,
            },
          ]}
        >
          {errorMessage}
        </ThemedText>
      </View>
    )
  }

  const AttributeValue: React.FC<{ value: string | number | null; warn?: boolean }> = ({ value, warn }) => {
    return (
      <>
        {isDataUrl(value) ? (
          <Image style={styles.imageAttr} source={{ uri: value as string }} />
        ) : (
          <ThemedText
            variant="bold"
            style={[
              styles.textContainer,
              { color: warn ? ColorPalette.notification.warnText : styles.textContainer.color },
            ]}
            testID={testIdWithKey('AttributeValue')}
          >
            {value}
          </ThemedText>
        )}
      </>
    )
  }

  const renderCardAttribute = (item: Attribute & Predicate) => {
    const { label, value } = parseAttribute(item)
    const parsedValue = formatIfDate(item.format, value) ?? ''
    return (
      <View style={styles.cardAttributeContainer}>
        {/* Render attribute label */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {credentialErrors.includes(CredentialErrors.NotInWallet) && (
            <Icon
              testID={testIdWithKey('AttributeNameErrorIcon')}
              style={{ paddingTop: 2, paddingHorizontal: 2 }}
              name="close"
              color={ListItems.proofError.color}
              size={ListItems.recordAttributeText.fontSize}
            />
          )}
          <AttributeLabel label={label} />
        </View>
        {/* Render attribute value */}
        {!credentialErrors.includes(CredentialErrors.NotInWallet) && !item.hasError && (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {flaggedAttributes?.includes(label) && !item.pValue && proof && (
              <Icon
                testID={testIdWithKey('AttributeNameWarningIcon')}
                style={{ paddingTop: 2, paddingHorizontal: 2 }}
                name="warning"
                color={ColorPalette.notification.warnIcon}
                size={ListItems.recordAttributeText.fontSize}
              />
            )}
            <AttributeValue warn={flaggedAttributes?.includes(label) && !item.pValue && proof} value={parsedValue} />
          </View>
        )}
        {/* Render attribute missing from credential error */}
        {!credentialErrors.includes(CredentialErrors.NotInWallet) && item.hasError && (
          <AttributeErrorLabel
            errorMessage={t('ProofRequest.MissingAttribute', {
              name: overlay.bundle?.labelOverlay?.attributeLabels[label] ?? startCase(label),
            })}
          />
        )}
        {/* Render predicate not satisfied error */}
        {!credentialErrors.includes(CredentialErrors.NotInWallet) &&
          item.satisfied != undefined &&
          item.satisfied === false && <AttributeErrorLabel errorMessage={t('ProofRequest.PredicateNotSatisfied')} />}
      </View>
    )
  }

  const CredentialCardPrimaryBodyFooter: React.FC = () => {
    if (hasAltCredentials && handleAltCredChange) {
      return (
        <CredentialActionFooter
          onPress={handleAltCredChange}
          text={t('ProofRequest.ChangeCredential')}
          testID={'ChangeCredential'}
          textColor={
            isBranding11
              ? credentialTextColor(ColorPalette, overlay.brandingOverlay?.primaryBackgroundColor)
              : undefined
          }
        />
      )
    }
    if (Boolean(credentialErrors.length) && helpAction) {
      return (
        <CredentialActionFooter
          onPress={helpAction}
          text={t('ProofRequest.GetThisCredential')}
          testID={'GetThisCredential'}
          textColor={
            isBranding11
              ? credentialTextColor(ColorPalette, overlay.brandingOverlay?.primaryBackgroundColor)
              : undefined
          }
        />
      )
    }
    return <></>
  }

  const CredentialCardPrimaryBody: React.FC = () => {
    return (
      <View testID={testIdWithKey('CredentialCardPrimaryBody')} style={styles.primaryBodyContainer}>
        {brandingOverlayType === BrandingOverlayType.Branding10 && (
          <CredentialIssuerBody
            overlay={overlay}
            overlayType={brandingOverlayType}
            proof={proof}
            hasBody={!(overlay.metaOverlay?.issuer === 'Unknown Contact' && proof)}
          />
        )}

        <View style={styles.primaryBodyNameContainer}>
          <ThemedText
            variant="bold"
            testID={testIdWithKey('CredentialName')}
            style={[
              styles.textContainer,
              styles.credentialName,
              {
                color: allPI && proof ? ColorPalette.notification.warnText : styles.textContainer.color,
              },
            ]}
          >
            {overlay.metaOverlay?.name}
          </ThemedText>
        </View>
        {extraOverlayParameter && !displayItems && (
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <ThemedText
              variant="caption"
              style={{
                color: styles.textContainer.color,
              }}
            >
              {extraOverlayParameter.label ?? startCase(extraOverlayParameter.name || '')}:{' '}
              {extraOverlayParameter.value}
            </ThemedText>
          </View>
        )}

        {/* Render Error text at the top of the credential card */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {credentialErrors.includes(CredentialErrors.NotInWallet) && (
            <>
              <Icon style={styles.errorIcon} name="close" size={30} />
              <ThemedText style={styles.errorText} testID={testIdWithKey('RevokedOrNotAvailable')}>
                {t('ProofRequest.NotAvailableInYourWallet')}
              </ThemedText>
            </>
          )}
        </View>
        <FlatList
          data={cardData}
          scrollEnabled={false}
          initialNumToRender={cardData?.length}
          renderItem={({ item }) => {
            return renderCardAttribute(item as Attribute & Predicate)
          }}
          ListFooterComponent={
            <>
              {brandingOverlayType === BrandingOverlayType.Branding11 && (
                <CredentialIssuerBody
                  overlay={overlay}
                  overlayType={brandingOverlayType}
                  proof={proof}
                  hasBody={!(overlay.metaOverlay?.issuer === 'Unknown Contact' && proof)}
                />
              )}
              <CredentialCardPrimaryBodyFooter />
            </>
          }
        />
      </View>
    )
  }

  /**
   * Returns the background color for the slice of the card.
   *
   * @return {ColorValue} - The background color for the slice.
   */
  function getSliceBackgroundColor(): ColorValue {
    return (
      overlay.brandingOverlay?.secondaryBackgroundColor ??
      'transparent'
    )
  }

  function normalizeBrandingOverlay(
    overlay?: BrandingOverlay | any
  ): BrandingOverlay | undefined {
    if (!overlay) return overlay

    // Mutate in place to preserve class + private fields
    if (!overlay.primaryBackgroundColor && overlay.primary_background_color) {
      overlay.primaryBackgroundColor = overlay.primary_background_color
    }

    if (!overlay.secondaryBackgroundColor && overlay.secondary_background_color) {
      overlay.secondaryBackgroundColor = overlay.secondary_background_color
    }

    if (!overlay.backgroundImage && overlay.background_image) {
      overlay.backgroundImage = overlay.background_image
    }

    if (!overlay.primaryAttribute && overlay.primary_attribute) {
      overlay.primaryAttribute = overlay.primary_attribute
    }

    if (!overlay.secondaryAttribute && overlay.secondary_attribute) {
      overlay.secondaryAttribute = overlay.secondary_attribute
    }

    if (!overlay.svgTemplateUrl && overlay.svg_template_url) {
      overlay.svgTemplateUrl = overlay.svg_template_url
    }

    if (!overlay.svgBindings && overlay.svg_bindings) {
      overlay.svgBindings = overlay.svg_bindings
    }

    return overlay as BrandingOverlay
  }

  const CredentialCardSecondaryBody: React.FC = () => {
    // If the slice is hidden, we return an empty view with the same styles
    if (hideSlice) {
      return (
        <View
          testID={testIdWithKey('CredentialCardSecondaryBody')}
          style={[
            styles.secondaryBodyContainer,
            {
              backgroundColor: 'transparent',
              overflow: 'hidden',
            },
          ]}
        />
      )
    }

    return (
      <View
        testID={testIdWithKey('CredentialCardSecondaryBody')}
        style={[
          styles.secondaryBodyContainer,
          {
            backgroundColor: getSliceBackgroundColor(),
            overflow: 'hidden',
          },
        ]}
      >
        {overlay.brandingOverlay?.backgroundImageSlice && (
          <ImageBackground
            source={toImageSource(overlay.brandingOverlay.backgroundImageSlice)}
            style={{ flexGrow: 1 }}
            imageStyle={{
              borderTopLeftRadius: borderRadius,
              borderBottomLeftRadius: borderRadius,
            }}
          />
        )}
      </View>
    )
  }

  const CredentialCardStatus: React.FC<{
    status?: 'error' | 'warning'
  }> = ({ status }) => {
    return (
      <View
        testID={testIdWithKey('CredentialCardStatus')}
        style={[styles.statusContainer, { position: 'absolute', right: 0, top: 0 }]}
      >
        {status ? (
          <View
            style={[
              styles.statusContainer,
              {
                backgroundColor: status === 'error' ? ColorPalette.notification.error : ColorPalette.notification.warn,
              },
            ]}
          >
            <Icon
              size={0.7 * logoHeight}
              style={{ color: status === 'error' ? ColorPalette.semantic.error : ColorPalette.notification.warnIcon }}
              name={status}
            />
          </View>
        ) : (
          <View style={styles.statusContainer} />
        )}
      </View>
    )
  }

  const CredentialCard: React.FC<{ status?: 'error' | 'warning' }> = ({ status }) => {
    const issuerAccessibilityLabel = overlay.metaOverlay?.issuer
      ? `${t('Credentials.IssuedBy')} ${overlay.metaOverlay?.issuer}`
      : ''
    const watermarkLabel = overlay.metaOverlay?.watermark ? overlay.metaOverlay?.watermark + ',' : ''
    const accessibilityLabel = isBranding11
      ? `${watermarkLabel} ${overlay.metaOverlay?.name ?? ''} ${t('Credentials.Credential')}${
          cardData.length > 0 ? ',' : ''
        }` +
        cardData.map((item) => {
          const { label, value } = parseAttribute(item as Attribute & Predicate)
          if (label && value) {
            return ` ${label}, ${value}`
          }
        }) +
        `, ${issuerAccessibilityLabel}`
      : `${issuerAccessibilityLabel}, ${watermarkLabel} ${overlay.metaOverlay?.name ?? ''} ${t(
          'Credentials.Credential'
        )}.` +
        cardData.map((item) => {
          const { label, value } = parseAttribute(item as Attribute & Predicate)
          if (label && value) {
            return ` ${label}, ${value}`
          }
        })

    const baseBackgroundColor =
      overlay.brandingOverlay?.primaryBackgroundColor ?? '#1e3a5f'

    const secondaryBackgroundColor =
      overlay.brandingOverlay?.secondaryBackgroundColor

    const hasGradient = Boolean(secondaryBackgroundColor) 

    // const hasGradientBackground = Boolean(overlay.brandingOverlay?.secondaryBackgroundColor)

    const MainCredentialBody = () => (
      <View style={styles.cardContainer} accessible={true} accessibilityLabel={accessibilityLabel}>
        {/* Base background */}
        <View
          style={[
            StyleSheet.absoluteFillObject,
            { borderRadius, backgroundColor: baseBackgroundColor },
          ]}
        />

        {/* Gradient (135deg) */}
        {hasGradient && (
          <Svg style={StyleSheet.absoluteFillObject}>
            <Defs>
              <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={baseBackgroundColor} />
                <Stop offset="100%" stopColor={secondaryBackgroundColor!} />
              </LinearGradient>
            </Defs>
            <Rect
              width="100%"
              height="100%"
              rx={borderRadius}
              ry={borderRadius}
              fill={`url(#${gradientId})`}
            />
          </Svg>
        )}

        {/* Background image (ESSI puts it ON TOP of gradient) */}
        {overlay.brandingOverlay?.backgroundImage && (
          <Image
            source={toImageSource(overlay.brandingOverlay.backgroundImage)}
            style={[
              StyleSheet.absoluteFillObject,
              { borderRadius, opacity: 0.9 },
            ]}
            resizeMode="cover"
          />
        )}
        <CredentialCardSecondaryBody />
        <CredentialCard11Logo noLogoText={logoText} overlay={overlay} elevated={elevated} />
        <CredentialCardPrimaryBody />
        <CredentialCardStatus status={status} />
        {credentialErrors.includes(CredentialErrors.Revoked) && (
          <View
            testID={testIdWithKey('CredentialRevokedScrim')}
            pointerEvents="none"
            style={[StyleSheet.absoluteFillObject, revokedStyles.scrim, { borderRadius }]}
          >
            <ThemedText style={revokedStyles.scrimLabel}>{t('CredentialDetails.Revoked')}</ThemedText>
          </View>
        )}
      </View>
    )
    return (
      <>
        <MainCredentialBody />
      </>
    )
  }

  const getCredentialStatus = (): 'error' | 'warning' | undefined => {
    // Revocation is communicated via the full-card grey scrim (see CredentialCard),
    // not this badge, so it's not one of the statuses returned here.
    if (allPI && proof) {
      return 'warning'
    }
    return undefined
  }
  return overlay.bundle ? (
    <View
      style={[
        styles.container,
        style,
        { elevation: elevated ? 5 : 0, overflow: elevated ? 'visible' : 'hidden' },
        hasAltCredentials ? styles.selectedCred : undefined,
      ]}
      onLayout={(event) => {
        setDimensions({ cardHeight: event.nativeEvent.layout.height, cardWidth: event.nativeEvent.layout.width })
      }}
    >
      <TouchableOpacity
        accessible={false}
        accessibilityLabel={typeof onPress === 'undefined' ? undefined : t('Credentials.CredentialDetails')}
        disabled={typeof onPress === 'undefined' ? true : false}
        onPress={onPress}
        style={[styles.container, style]}
        testID={testIdWithKey('ShowCredentialDetails')}
      >
        <View testID={testIdWithKey('CredentialCard')} style={{ overflow: 'hidden' }}>
          {overlay.metaOverlay?.watermark && (
            <CardWatermark
              width={dimensions.cardWidth}
              height={dimensions.cardHeight}
              style={{ color: fontColorWithHighContrast() }}
              watermark={overlay.metaOverlay?.watermark}
            />
          )}
          <CredentialCard
            // if the credential is revoked and we are not in a proof context
            // display a small error icon in the top right of the credential card
            status={getCredentialStatus()}
          />
        </View>
      </TouchableOpacity>
    </View>
  ) : null
}

export default CredentialCard11
