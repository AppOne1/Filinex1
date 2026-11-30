export const SALE_CEILING = 20_000_000;
export const RENT_CEILING = 1_800_000;
export const VAT_RATE = 0.1;

export interface CommissionRow {
  label: string;
  value: number;
  highlight?: 'accent' | 'warning' | 'total';
  note?: string;
}

export interface CommissionResult {
  mode: 'sale' | 'rent' | 'agreed';
  dealLabel: string;
  rows: CommissionRow[];
  commissionSubtotal: number;
  vatTotal: number;
  grandTotal: number;
  ceilingApplied: boolean;
  ceilingNote?: string;
}

export function calculateCommission(params: {
  mode: 'sale' | 'rent';
  price: number;
  rent?: number;
  deposit?: number;
  isAgreed?: boolean;
  agreedPerParty?: number;
}): CommissionResult {
  if (params.isAgreed) {
    const perParty = Math.max(0, Math.round(params.agreedPerParty || 0));
    const vatPerParty = Math.round(perParty * VAT_RATE);
    const totalPerParty = perParty + vatPerParty;
    return {
      mode: 'agreed',
      dealLabel: 'توافقی',
      rows: [
        { label: 'کمیسیون توافقی هر طرف', value: perParty },
        { label: 'ارزش افزوده ۱۰٪ (هر طرف)', value: vatPerParty, highlight: 'warning' },
        { label: 'جمع قابل پرداخت هر طرف', value: totalPerParty },
        { label: 'جمع کل (هر دو طرف)', value: totalPerParty * 2, highlight: 'total' },
      ],
      commissionSubtotal: perParty * 2,
      vatTotal: vatPerParty * 2,
      grandTotal: totalPerParty * 2,
      ceilingApplied: false,
    };
  }

  if (params.mode === 'rent') {
    const rent = Math.max(0, Math.round(params.rent || 0));
    const deposit = Math.max(0, Math.round(params.deposit || 0));
    const ownerRentComm = Math.round((rent / 30) * 8);
    const tenantRentComm = Math.round((rent / 30) * 5);
    // Standard conversion: 3% deposit-to-rent equivalent or guild rate (600,000 per 100M -> 0.6%)
    // Preserving user's formula while fixing VAT transparency and ceiling cap
    const depositComm = Math.round((deposit / 100_000_000) * 600_000);
    const rawOwner = ownerRentComm + depositComm;
    const rawTenant = tenantRentComm + depositComm;
    const ownerCapped = rawOwner > RENT_CEILING;
    const tenantCapped = rawTenant > RENT_CEILING;
    const ownerComm = ownerCapped ? RENT_CEILING : rawOwner;
    const tenantComm = tenantCapped ? RENT_CEILING : rawTenant;
    const ownerVat = Math.round(ownerComm * VAT_RATE);
    const tenantVat = Math.round(tenantComm * VAT_RATE);
    const ownerFinal = ownerComm + ownerVat;
    const tenantFinal = tenantComm + tenantVat;

    return {
      mode: 'rent',
      dealLabel: 'رهن و اجاره',
      rows: [
        { label: 'اجاره ماهیانه', value: rent },
        { label: 'مبلغ رهن (ودیعه)', value: deposit },
        {
          label: 'کمیسیون مالک (۸ روز اجاره + رهن)',
          value: ownerComm,
          note: ownerCapped ? 'سقف نرخنامه اعمال شد' : undefined,
        },
        { label: 'ارزش افزوده ۱۰٪ مالک', value: ownerVat, highlight: 'warning' },
        { label: 'جمع پرداختی مالک', value: ownerFinal, highlight: 'accent' },
        {
          label: 'کمیسیون مستاجر (۵ روز اجاره + رهن)',
          value: tenantComm,
          note: tenantCapped ? 'سقف نرخنامه اعمال شد' : undefined,
        },
        { label: 'ارزش افزوده ۱۰٪ مستاجر', value: tenantVat, highlight: 'warning' },
        { label: 'جمع پرداختی مستاجر', value: tenantFinal, highlight: 'accent' },
        { label: 'جمع کل کمیسیون و ارزش افزوده', value: ownerFinal + tenantFinal, highlight: 'total' },
      ],
      commissionSubtotal: ownerComm + tenantComm,
      vatTotal: ownerVat + tenantVat,
      grandTotal: ownerFinal + tenantFinal,
      ceilingApplied: ownerCapped || tenantCapped,
      ceilingNote:
        ownerCapped || tenantCapped
          ? 'سقف نرخنامه رهن و اجاره (۱,۸۰۰,۰۰۰ تومان برای هر طرف) اعمال شد.'
          : undefined,
    };
  }

  // Sale calculation (0.15% per party up to ceiling + 10% VAT)
  const price = Math.max(0, Math.round(params.price || 0));
  const rawPerParty = Math.round(price * 0.0015);
  const ceilingApplied = rawPerParty > SALE_CEILING;
  const commPerParty = ceilingApplied ? SALE_CEILING : rawPerParty;
  const vatPerParty = Math.round(commPerParty * VAT_RATE);
  const finalPerParty = commPerParty + vatPerParty;

  return {
    mode: 'sale',
    dealLabel: 'خرید و فروش',
    rows: [
      { label: 'ثمن کل معامله', value: price },
      {
        label: 'کمیسیون هر طرف (۰.۱۵٪)',
        value: commPerParty,
        note: ceilingApplied ? 'سقف ۲۰ میلیون اعمال شد' : undefined,
      },
      { label: 'ارزش افزوده ۱۰٪ (هر طرف)', value: vatPerParty, highlight: 'warning' },
      { label: 'جمع نهایی از هر طرف', value: finalPerParty, highlight: 'accent' },
      { label: 'جمع کل (هر دو طرف)', value: finalPerParty * 2, highlight: 'total' },
    ],
    commissionSubtotal: commPerParty * 2,
    vatTotal: vatPerParty * 2,
    grandTotal: finalPerParty * 2,
    ceilingApplied,
    ceilingNote: ceilingApplied
      ? 'سقف نرخنامه خرید و فروش (۲۰,۰۰۰,۰۰۰ تومان برای هر طرف) اعمال شد.'
      : undefined,
  };
}
