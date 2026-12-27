const REDEEM_CODE_PATH_PATTERN = /^\/([a-z0-9]{1,16})$/i;

export function getRedeemCodeFromPath(pathname: string): string | null {
  const match = REDEEM_CODE_PATH_PATTERN.exec(pathname);
  return match?.[1]?.toUpperCase() ?? null;
}
