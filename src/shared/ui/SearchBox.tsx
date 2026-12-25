import { useEffect, useRef, useState } from 'react';
import { SearchInput } from './ListToolbar';

/** Search text kept in the address: typing stays immediate, the list follows once typing pauses. */
export function SearchBox({
  label,
  placeholder,
  value,
  onSearch,
}: {
  label: string;
  placeholder: string;
  value: string;
  onSearch: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  // The text this box last applied and the value last received: a value from elsewhere (the menu clears the
  // address) replaces the text, the box's own value coming back does not.
  const [applied, setApplied] = useState(value);
  const [received, setReceived] = useState(value);
  if (value !== received) {
    setReceived(value);
    if (value !== applied) {
      setApplied(value);
      setText(value);
    }
  }
  const timer = useRef<number | undefined>(undefined);
  const search = useRef(onSearch);
  useEffect(() => {
    search.current = onSearch;
  });
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <SearchInput
      label={label}
      placeholder={placeholder}
      maxLength={200}
      value={text}
      onChange={(next) => {
        setText(next);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          setApplied(next.trim());
          search.current(next.trim());
        }, 350);
      }}
    />
  );
}
