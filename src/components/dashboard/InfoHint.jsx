import { HelpCircle } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** A "?" that explains a figure in plain words. It opens on tap, so it works on phones too. */
export default function InfoHint({ label, children }) {
  if (!children) return null;
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`What does “${label}” mean?`}
        className="relative z-10 -m-2 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <HelpCircle size={15} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 rounded-xl border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-600 shadow-xl">
        <p className="mb-1 font-semibold text-slate-900">{label}</p>
        {children}
      </PopoverContent>
    </Popover>
  );
}
