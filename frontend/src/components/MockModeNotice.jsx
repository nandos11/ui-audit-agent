import { Info } from "lucide-react";

export default function MockModeNotice({ show }) {
  if (!show) return null;

  return (
    <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
      <Info className="mt-0.5 shrink-0" size={18} />
      <p>
        Mock audit result generated because the active model provider could not complete. If using
        Hugging Face, check the API key; if using local Transformers, check the optional model
        dependencies and local compute.
      </p>
    </div>
  );
}
