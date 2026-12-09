/** Share-card art for "How it works": a call stack beside two queues. */

const chip = (label: string, bg: string, color: string) => (
  <div
    style={{
      display: "flex",
      padding: "10px 16px",
      borderRadius: 10,
      background: bg,
      color,
      fontSize: 24,
      fontFamily: "monospace",
    }}
  >
    {label}
  </div>
);

const lane = (title: string, items: React.ReactNode[]) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", fontSize: 20, color: "#737373" }}>{title}</div>
    <div style={{ display: "flex", gap: 10 }}>{items}</div>
  </div>
);

export const loopArt = (
  <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
    {lane("Call stack", [chip("main()", "#e5e5e5", "#262626"), chip("log('A')", "#e5e5e5", "#262626")])}
    {lane("Microtasks", [chip(".then", "#d1fae5", "#065f46"), chip("await", "#ccfbf1", "#115e59")])}
    {lane("Tasks", [chip("setTimeout", "#fef3c7", "#92400e"), chip("click", "#ede9fe", "#5b21b6")])}
  </div>
);

/** Share-card art for the Kafka explainer: three partition logs with keyed records. */
export const kafkaArt = (
  <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
    {lane("Partition 0", [chip("#0 user-2", "#fef3c7", "#92400e"), chip("#1 user-2", "#fef3c7", "#92400e")])}
    {lane("Partition 1", [chip("#0 user-3", "#d1fae5", "#065f46")])}
    {lane("Partition 2", [chip("#0 user-1", "#e0f2fe", "#075985"), chip("#1 user-1", "#e0f2fe", "#075985"), chip("#2 user-1", "#e0f2fe", "#075985")])}
  </div>
);
