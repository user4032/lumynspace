"use client"

import { ChevronDown } from "lucide-react"
import { Button } from "./button"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "./dropdown-menu"

export function ChoiceMenu({ value, options, onValueChange, label, placeholder="Обрати…", disabled=false }: {
  value?: string
  options: { value:string;label:string }[]
  onValueChange:(value:string)=>void
  label:string
  placeholder?:string
  disabled?:boolean
}) {
  return <DropdownMenu><DropdownMenuTrigger asChild>
    <Button type="button" variant="outline" size="sm" disabled={disabled} aria-label={label} className="max-w-full justify-between gap-3">
      <span className="truncate">{options.find(option=>option.value===value)?.label ?? placeholder}</span><ChevronDown className="size-3.5 opacity-60"/>
    </Button>
  </DropdownMenuTrigger><DropdownMenuContent className="min-w-56" align="start">
    <DropdownMenuRadioGroup value={value ?? ""} onValueChange={onValueChange} aria-label={label}>
      {options.map(option=><DropdownMenuRadioItem key={option.value} value={option.value} className="py-2">{option.label}</DropdownMenuRadioItem>)}
    </DropdownMenuRadioGroup>
  </DropdownMenuContent></DropdownMenu>
}
