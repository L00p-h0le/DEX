import { useSettings } from '../hooks/useSettings';

const PRESETS = [10, 50, 100]; // bps

/** Inline slippage / deadline controls (moves into a gear popover in Week 2). */
export function SettingsBar() {
  const { slippageBps, deadlineMinutes, setSettings } = useSettings();
  return (
    <div className="flex flex-wrap gap-4 items-center text-xs font-bold uppercase">
      <label className="flex gap-2 items-center">
        Slippage
        <select
          className="neo-input py-1 px-2 text-sm bg-white w-auto"
          value={slippageBps}
          onChange={(e) => setSettings({ slippageBps: Number(e.target.value) })}
        >
          {PRESETS.map((bps) => (
            <option key={bps} value={bps}>
              {(bps / 100).toFixed(1)}%
            </option>
          ))}
        </select>
      </label>
      <label className="flex gap-2 items-center">
        Deadline (min)
        <input
          type="number"
          min={1}
          max={180}
          className="neo-input py-1 px-2 text-sm bg-white w-16"
          value={deadlineMinutes}
          onChange={(e) => setSettings({ deadlineMinutes: Math.max(1, Number(e.target.value) || 1) })}
        />
      </label>
    </div>
  );
}
