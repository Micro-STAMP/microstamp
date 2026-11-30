// Standard code: letters, hyphen, number and an optional letter suffix (CAC-1, C-10, SF-2a).
const STANDARD_CODE = /^([A-Za-z]+)-(\d+)([A-Za-z]*)$/;

// code and createdAt are read loosely: systemic factors and recommendations have no code,
// and most read DTO interfaces do not declare the createdAt the API returns.
interface Coded {
    code?: string | null;
    createdAt?: string | number | null;
}

const text = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });

const createdAt = (item: Coded) => {
    const value = item.createdAt;
    const time = typeof value === 'number' ? value : Date.parse(value ?? '');
    return Number.isNaN(time) ? Number.MAX_SAFE_INTEGER : time;
};

// Standard codes come first, ordered by prefix, number and suffix (C-2 before C-10).
// Custom codes ("ativacao") and items without code come after them, in creation order.
export function compareByCode(itemA: object, itemB: object): number {
    const a = itemA as Coded;
    const b = itemB as Coded;
    const matchA = a.code?.trim().match(STANDARD_CODE);
    const matchB = b.code?.trim().match(STANDARD_CODE);

    if (matchA && !matchB) return -1;
    if (!matchA && matchB) return 1;

    if (matchA && matchB) {
        return text(matchA[1], matchB[1])
            || Number(matchA[2]) - Number(matchB[2])
            || text(matchA[3], matchB[3])
            || createdAt(a) - createdAt(b);
    }

    return createdAt(a) - createdAt(b) || text(a.code ?? '', b.code ?? '');
}

export function sortByCode<T extends object>(items: T[] | null | undefined): T[] {
    return [...(items ?? [])].sort(compareByCode);
}

export function nextCode(prefix: string, existingCodes: (string | null | undefined)[]): string {
    const pattern = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d+)$`, 'i');
    const max = existingCodes.reduce((acc, code) => {
        const match = code?.trim().match(pattern);
        return match ? Math.max(acc, Number(match[1])) : acc;
    }, 0);
    return `${prefix}-${max + 1}`;
}
