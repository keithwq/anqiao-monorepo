export const COOKIE_NAME = "crm_session";
export const MAX_AGE = 60 * 60 * 24 * 7;
export const SHANGJI_BASE_PATH = "/crm/shangji";
export const SHANGJI_API_BASE = "/crm/shangji/api";

export function shangjiApi(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SHANGJI_API_BASE}${normalized}`;
}
