/** The iOS app adds this to its user agent (apps/ios/capacitor.config.ts, appendUserAgent). */
export const NATIVE_UA_MARK = "NihongoSchoolApp/";

export const isNativeUserAgent = (ua: string | null | undefined) => !!ua && ua.includes(NATIVE_UA_MARK);
