// Formatters depend on the language: 1,5 mil (pt) · 1.5K (en) · 1,5 mil (es)
export const createFormatters = (intl: string, freeLabel: string) => {
  const compact = new Intl.NumberFormat(intl, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const number = new Intl.NumberFormat(intl, { maximumFractionDigits: 2 });
  const usd = new Intl.NumberFormat(intl, {
    style: "currency",
    currency: "USD",
  });
  const usdCompact = new Intl.NumberFormat(intl, {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  });

  return {
    compact: (value: number) => compact.format(value),
    number: (value: number) => number.format(value),
    usdCompact: (value: number) => usdCompact.format(value),
    // price 0 without being free = not for sale/no data -> "—"
    price: (price: number, isFree = false) =>
      isFree ? freeLabel : price > 0 ? usd.format(price) : "—",
    // 0 in SteamSpy = no data (not a real zero)
    orUnknown: (value: number, format: (n: number) => string) =>
      value > 0 ? format(value) : "—",
    bytes: (bytes: number) => {
      const units = ["B", "KB", "MB", "GB", "TB"];
      let value = bytes;
      let unit = 0;
      while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit++;
      }
      return `${number.format(value)} ${units[unit]}`;
    },
  };
};

export type Formatters = ReturnType<typeof createFormatters>;

export const steamUrl = (appId: number) =>
  `https://store.steampowered.com/app/${appId}`;

// shadcn theme colors (work in light and dark)
export const chartColor = (index: number) => `var(--chart-${(index % 5) + 1})`;

// long names truncated on the axis (the full name shows in the tooltip)
export const shortLabel = (value: unknown) => {
  const label = String(value);
  return label.length > 18 ? `${label.slice(0, 17)}…` : label;
};
