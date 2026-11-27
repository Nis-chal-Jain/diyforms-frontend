export type ConnectorToken = {
  _id: string
  name: string
  last4: string
  createdAt: string
  lastUsedAt?: string | null
}

export type NewConnectorToken = {
  token: string
  mcpUrl: string
}
