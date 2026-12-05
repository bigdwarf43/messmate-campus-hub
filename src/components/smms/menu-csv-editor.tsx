import { useRef, useState } from "react";
import { Download, FileUp, Pencil, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { menuToCsv } from "@/lib/menu-csv";
import { useMenuData } from "./menu-context";

export function MenuCsvEditor() {
  const { data, customized, storageError, importCsv, resetMenu } = useMenuData();
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const downloadCsv = () => {
    const url = URL.createObjectURL(new Blob([menuToCsv(data)], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "smms-weekly-menu.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    setError("");
    setMessage("Menu CSV downloaded. Edit it in a spreadsheet, then import it here.");
  };

  const uploadCsv = async (file: File | undefined) => {
    if (!file) return;
    setMessage("");
    setError("");
    try {
      if (file.size > 1_000_000) throw new Error("Choose a CSV smaller than 1 MB.");
      importCsv(await file.text());
      setMessage("Weekly menu updated and saved in this browser.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The CSV could not be imported.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <section className="panel mt-5 p-4" aria-label="Edit weekly menu with CSV">
      <div className="flex flex-wrap items-center gap-3">
        <Pencil className="shrink-0 text-primary" size={18} />
        <div className="min-w-48 flex-1">
          <h2 className="text-sm font-bold">Edit the whole menu with CSV</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Export, edit dishes or nutrition in a spreadsheet, then import. All 28 meals are required.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={downloadCsv}>
          <Download /> Export CSV
        </Button>
        <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
          <FileUp /> Import CSV
        </Button>
        {customized && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              resetMenu();
              setError("");
              setMessage("December 2026 menu restored.");
            }}
          >
            <RotateCcw /> Restore default
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        className="hidden"
        type="file"
        accept=".csv,text/csv"
        aria-label="Choose weekly menu CSV"
        onChange={(event) => void uploadCsv(event.target.files?.[0])}
      />
      {message && <p className="mt-3 text-xs font-medium text-primary" role="status">{message}</p>}
      {error && <p className="mt-3 text-xs font-medium text-destructive" role="alert">{error}</p>}
      {storageError && (
        <p className="mt-3 text-xs text-destructive" role="alert">
          Browser storage is unavailable or the saved menu is invalid. The default menu is shown until a valid CSV is imported.
        </p>
      )}
    </section>
  );
}
