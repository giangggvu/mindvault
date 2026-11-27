export const colors = {
  background: '#FBF8F4',
  surface: '#FFFFFF',
  text: '#2B2633',
  muted: '#7A7285',
  border: '#ECE6DF',
  primary: '#6C4FD3',
  primarySoft: '#EFEAFE',
  danger: '#C2413B',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const radius = { sm: 8, md: 14, lg: 20, pill: 999 };

export const font = {
  title: { fontSize: 24, fontWeight: '700' as const, color: colors.text },
  heading: { fontSize: 17, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  small: { fontSize: 13, color: colors.muted },
};
