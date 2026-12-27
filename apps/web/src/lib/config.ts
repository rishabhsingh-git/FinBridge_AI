export const config = {
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000',
  appName: process.env.NEXT_PUBLIC_APP_NAME || 'FinBridge',
  apiVersion: 'v1',
} as const;

export const apiUrl = (path: string): string => {
  const trimmed = path.startsWith('/') ? path.slice(1) : path;
  return `${config.apiBaseUrl}/${config.apiVersion}/${trimmed}`;
};
