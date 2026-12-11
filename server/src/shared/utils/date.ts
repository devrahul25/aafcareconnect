/**
 * Add calendar months without day-of-month overflow (e.g. Jan 31 + 1 month -> Feb 28/29).
 */
export function addMonthsSafely(baseDate: Date, months: number): Date {
    const result = new Date(baseDate.getTime());
    const targetDay = result.getDate();
    result.setDate(1);
    result.setMonth(result.getMonth() + months);
    const lastDayOfTargetMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
    result.setDate(Math.min(targetDay, lastDayOfTargetMonth));
    return result;
}

/**
 * Resolve course certificate validity in months (defaults to 12 if unset) and compute expiry date.
 */
export function resolveValidityMonths(expiryMonths: number | null | undefined): number {
    if (expiryMonths === null || expiryMonths === undefined) return 12;
    const parsed = Math.trunc(Number(expiryMonths));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 12;
}

export function computeCertificateExpiry(
    issueDate: Date,
    expiryMonths: number | null | undefined,
): Date | null {
    const months = resolveValidityMonths(expiryMonths);
    if (months <= 0) return null;
    return addMonthsSafely(issueDate, months);
}
