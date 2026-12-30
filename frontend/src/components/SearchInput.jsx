/*
From Uiverse.io by reglobby - https://uiverse.io/reglobby/hard-warthog-73
MIT License, Copyright (c) reglobby (murphyy)
*/
import { Search } from 'lucide-react'
import { cn } from '../lib/utils'
import './SearchInput.css'

export default function SearchInput({
  value,
  onChange,
  placeholder = 'Search by ID or applicant name...',
  className = '',
  'aria-label': ariaLabel = 'Search',
  ...props
}) {
  return (
    <div className={cn('docorg-search-wrap', className)}>
      <Search size={15} className="docorg-search-icon" aria-hidden="true" />
      <input
        type="search"
        className="docorg-search-input"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        {...props}
      />
    </div>
  )
}
