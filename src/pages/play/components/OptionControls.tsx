import clsx from 'clsx'
import { Button, Switch } from 'react-aria-components'

export function OptionRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6">
      <span className="text-xs font-medium text-white">{label}</span>
      {children}
    </div>
  )
}

export function OptionSwitch({
  isSelected,
  onChange,
  label,
}: {
  isSelected: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <Switch
      aria-label={label}
      isSelected={isSelected}
      onChange={onChange}
      className="group inline-flex cursor-pointer"
    >
      <div
        className={clsx(
          'relative inline-flex h-5 w-9 items-center rounded-full transition',
          isSelected ? 'bg-violet-500' : 'bg-[#322e3b]',
        )}
      >
        <span
          className={clsx(
            'absolute left-1 h-3.5 w-3.5 rounded-full bg-white transition-transform',
            isSelected && 'translate-x-4',
          )}
        />
      </div>
    </Switch>
  )
}

export function OptionSegmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (value: T) => void
  options: Array<{ id: T; label: string }>
  label: string
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex items-center rounded-md border border-white/10 bg-white/5 p-0.5"
    >
      {options.map((option) => (
        <Button
          key={option.id}
          aria-pressed={value === option.id}
          onPress={() => onChange(option.id)}
          className={clsx(
            'rounded px-2.5 py-0.5 text-xs font-medium transition',
            value === option.id ? 'bg-white text-black' : 'text-gray-400 hover:text-white',
          )}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}

export function OptionSelect({
  value,
  onChange,
  options,
  label,
}: {
  value: string
  onChange: (value: string) => void
  options: Array<{ id: string; label: string }>
  label: string
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border border-white/10 bg-[#1e2028] px-2 py-1 text-xs text-gray-200 outline-none focus:border-violet-500/60"
    >
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  )
}
