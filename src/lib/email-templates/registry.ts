import type { ComponentType } from 'react'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  to?: string
}

import { template as rateConfirmation } from './rate-confirmation'
import { template as rateConfirmationSigned } from './rate-confirmation-signed'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'rate-confirmation': rateConfirmation,
  'rate-confirmation-signed': rateConfirmationSigned,
}
