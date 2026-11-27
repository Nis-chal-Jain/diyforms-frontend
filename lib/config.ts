export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8000"

export const API_USERS = `${API_BASE_URL}/api/v1/users`
export const API_FORMS = `${API_BASE_URL}/api/v1/forms`
export const API_RESPONSES = `${API_BASE_URL}/api/v1/responses`
export const API_ANALYTICS = `${API_BASE_URL}/api/v1/analytics`
export const API_CONNECTOR_TOKENS = `${API_BASE_URL}/api/v1/connector-tokens`
