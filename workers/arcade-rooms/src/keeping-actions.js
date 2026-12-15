// Generated from Keeping Up src/persistence/action-validation.ts with Node stripTypeScriptTypes.
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_ACTIONS = 10_000;
export function isSaveAction(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const a = value;
    const fields = {
        cityLife: {
            choice: (v)=>[
                    'Courier',
                    'Repairs',
                    'Bakery',
                    'order',
                    'contract',
                    'cooperative',
                    'mentor',
                    'gear',
                    'Dog',
                    'Cat',
                    'Fish',
                    'care',
                    'desk',
                    'lamp',
                    'sofa',
                    'visit',
                    'house',
                    'studio'
                ].includes(v)
        },
        work: {
            timeUnits: (v)=>[
                    4,
                    8,
                    12
                ].includes(v)
        },
        gig: {
            timeUnits: (v)=>[
                    4,
                    8
                ].includes(v)
        },
        rest: {
            timeUnits: (v)=>[
                    4,
                    8
                ].includes(v)
        },
        applyForJob: {
            jobId: id,
            useReferral: (v)=>v === undefined || typeof v === 'boolean'
        },
        buyFood: {
            tier: (v)=>v === undefined || [
                    'budget',
                    'standard',
                    'fresh'
                ].includes(v)
        },
        buyItem: {
            itemId: id
        },
        sellItem: {
            itemId: id
        },
        study: {
            certificateId: id
        },
        rplAssess: {
            certificateId: id
        },
        moveHome: {
            housingId: id
        },
        travel: {
            destinationId: id,
            modeId: id
        },
        subscribe: {
            itemId: id
        },
        cancelSubscription: {
            itemId: id
        },
        trade: {
            direction: (v)=>v === 'buy' || v === 'sell',
            amount
        },
        vault: {
            direction: (v)=>v === 'deposit' || v === 'withdraw',
            amount
        },
        payDebt: {
            amount
        },
        post: {
            style: (v)=>[
                    'post',
                    'live',
                    'doomscroll'
                ].includes(v)
        },
        treatment: {
            kind: (v)=>[
                    'therapy',
                    'urgent'
                ].includes(v)
        },
        socialise: {
            kind: (v)=>[
                    'catch-up',
                    'community-support'
                ].includes(v)
        },
        ambient: {
            kind: (v)=>[
                    'beg',
                    'loiter',
                    'browse'
                ].includes(v)
        },
        respondToEvent: {
            choiceId: id
        },
        askContact: {
            contactId: id
        },
        endWeek: {}
    };
    const schema = typeof a.type === 'string' && Object.hasOwn(fields, a.type) ? fields[a.type] : undefined;
    return Boolean(schema && Object.keys(a).every((key)=>key === 'type' || Object.hasOwn(schema, key)) && Object.entries(schema).every(([key, validate])=>validate(a[key])));
}
function id(value) {
    return typeof value === 'string' && /^[a-z0-9-]{1,100}$/.test(value);
}
function amount(value) {
    return Number.isSafeInteger(value) && value > 0;
}
