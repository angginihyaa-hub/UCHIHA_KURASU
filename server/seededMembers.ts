export interface SeededMemberDefinition {
  memberId: string;
  placeholderKey: string;
  fullName: string;
}

export const SEEDED_MEMBERS: SeededMemberDefinition[] = [
  { memberId: 'uchiha-member-01', placeholderKey: 'pending_01', fullName: 'ALYA MUTIA' },
  { memberId: 'uchiha-member-02', placeholderKey: 'pending_02', fullName: 'ANIFTA RAYA NUGRAHA' },
  { memberId: 'uchiha-member-03', placeholderKey: 'pending_03', fullName: 'AURIL RIZKI PAUJIAH' },
  { memberId: 'uchiha-member-04', placeholderKey: 'pending_04', fullName: 'DINI NURAENI' },
  { memberId: 'uchiha-member-05', placeholderKey: 'pending_05', fullName: 'HEDI' },
  { memberId: 'uchiha-member-06', placeholderKey: 'pending_06', fullName: 'INDRA BAYU PRAHARA' },
  { memberId: 'uchiha-member-07', placeholderKey: 'pending_07', fullName: 'M FAHRI IBRAHIM' },
  { memberId: 'uchiha-member-08', placeholderKey: 'pending_08', fullName: 'M FACHRI FERIANSYAH' },
  { memberId: 'uchiha-member-09', placeholderKey: 'pending_09', fullName: 'M YAZID ZIDAN' },
  { memberId: 'uchiha-member-10', placeholderKey: 'pending_10', fullName: 'MOCH FASHYA EKA PUTRA' },
  { memberId: 'uchiha-member-11', placeholderKey: 'pending_11', fullName: 'MOCH GERRY GERALDY K' },
  { memberId: 'uchiha-member-12', placeholderKey: 'pending_12', fullName: 'MOCH GILMAN RAMADHAN' },
  { memberId: 'uchiha-member-13', placeholderKey: 'pending_13', fullName: 'MOH AZRIL FADILLAH' },
  { memberId: 'uchiha-member-14', placeholderKey: 'pending_14', fullName: 'NAJMAH KOMARA SARI' },
  { memberId: 'uchiha-member-15', placeholderKey: 'pending_15', fullName: 'NAYSILA AGUSTIN' },
  { memberId: 'uchiha-member-16', placeholderKey: 'pending_16', fullName: 'NENG RIANA LUSIANA SUHERMAN' },
  { memberId: 'uchiha-member-17', placeholderKey: 'pending_17', fullName: 'NURWAHID' },
  { memberId: 'uchiha-member-18', placeholderKey: 'pending_18', fullName: 'PERDIANSYAH' },
  { memberId: 'uchiha-member-19', placeholderKey: 'pending_19', fullName: 'PUTRI AINA' },
  { memberId: 'uchiha-member-20', placeholderKey: 'pending_20', fullName: 'RIKI' },
  { memberId: 'uchiha-member-21', placeholderKey: 'pending_21', fullName: 'RESDI' },
  { memberId: 'uchiha-member-22', placeholderKey: 'pending_22', fullName: 'SIRGILAH' },
  { memberId: 'uchiha-member-23', placeholderKey: 'pending_23', fullName: 'SITI INDAH AYU PUTRI' },
  { memberId: 'uchiha-member-24', placeholderKey: 'pending_24', fullName: 'SITI SAPAAH' },
  { memberId: 'uchiha-member-25', placeholderKey: 'pending_25', fullName: 'SYAEFUL ALAM' },
  { memberId: 'uchiha-member-26', placeholderKey: 'pending_26', fullName: 'YULI ZENI PERMATA SARI' },
  { memberId: 'uchiha-member-27', placeholderKey: 'pending_27', fullName: 'YUNI OKTAVIANI' },
];

export function normalizeMemberName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toUpperCase();
}
