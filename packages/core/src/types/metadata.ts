export enum CredentialMetadata {
  customMetadata = 'customMetadata',
}

export interface credentialCustomMetadata {
  revoked_seen?: boolean
  revoked_detail_dismissed?: boolean
  accepted_seen?: boolean
}

export enum BasicMessageMetadata {
  customMetadata = 'customMetadata',
}

export interface basicMessageCustomMetadata {
  seen?: boolean
}
