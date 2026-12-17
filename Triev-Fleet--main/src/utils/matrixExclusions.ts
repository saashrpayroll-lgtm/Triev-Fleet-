export const exclusionLabels = {
    excludeNewAllotments: 'New Allotments (≤ 36h)',
    excludeStolen: 'Stolen Vehicles',
    excludeCompanyTagged: 'Company Tagged',
    excludeZomatoVIP: 'Zomato VIP',
};

export type MatrixExclusions = Record<keyof typeof exclusionLabels, boolean>;

export function readExclusions(value?: Partial<MatrixExclusions> | null): MatrixExclusions {
    return {
        excludeNewAllotments: Boolean(value?.excludeNewAllotments),
        excludeStolen: Boolean(value?.excludeStolen),
        excludeCompanyTagged: Boolean(value?.excludeCompanyTagged),
        excludeZomatoVIP: value?.excludeZomatoVIP === true,
    };
}

type MatrixRider = {
    status?: string | null;
    chassis_number?: string | null;
    chassisNumber?: string | null;
};

// Only the VIP rule changes the denominator. Other exclusions apply to risk counts.
export function activeMatrixRiders<T extends MatrixRider>(riders: T[], excludeZomatoVIP: boolean): T[] {
    return riders.filter(rider => {
        if (String(rider.status ?? '').trim().toLowerCase() !== 'active') return false;
        return !excludeZomatoVIP || ![rider.chassis_number, rider.chassisNumber].some(
            value => String(value ?? '').trim().toUpperCase().startsWith('P6DSVFMSP')
        );
    });
}
