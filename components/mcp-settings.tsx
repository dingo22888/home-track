"use client"

import { useState, useEffect } from "react"
import { mcpConnections, revokeMcp } from "@/lib/actions"
import { useI18n } from "@/lib/i18n"
import { origin } from "@/lib/site"
import { Button } from "./ui/button"
import { Card, CardHeader, CardContent, CardTitle } from "./ui/card"
import { toast } from "sonner"

export function McpSettings() {
  const { language, formatDate } = useI18n()
  const de = language === "de"
  const [connections,setConnections] = useState<Awaited<ReturnType<typeof mcpConnections>> | null>()
  useEffect(() => { mcpConnections().then(setConnections).catch(() => setConnections(null)) }, [])
  const url = origin + "/api/mcp"
  const prompt = de
    ? "Lies die Zählerfotos aus dem beigefügten Archiv. Prüfe zuerst, ob du die Originaldateien mit Aufnahmedatum (EXIF DateTimeOriginal) auslesen kannst. Ohne verlässliches Datum separat auflisten, kein Dateiänderungsdatum verwenden. Ordne die Fotos mit list_consumers zu. Prüfe Einheit, Zählwerk, Dezimalstellen und mögliche doppelte Fotos. Keine Werte raten. Verarbeite pro Zähler chronologisch in Blöcken von maximal 100. Nutze preview_readings mit kurzen Bildreferenzen, zeige die Zusammenfassung und warte auf meine Freigabe. Importiere dann mit import_readings nur freigegebene Blöcke. Melde bereits vorhandene, unklare und abweichende Einträge einzeln und gleiche die Anzahl zum Schluss mit den Fotos ab."
    : "Read the meter photos in the archive. Check whether you can extract capture dates from original files (EXIF DateTimeOriginal). Never infer dates from modification times. Use list_consumers, verify meter, unit and decimals. Never guess. Process chronologically per meter in batches of up to 100. Use preview_readings with short photo references. Summarize and wait for approval before calling import_readings. Report uncertain, duplicate and conflicting entries separately and reconcile the photo count."
  return <Card>
    <CardHeader><CardTitle>ChatGPT · MCP</CardTitle></CardHeader>
    <CardContent className="grid min-w-0 gap-4 text-sm">
      <p>{de ? "Füge in ChatGPT einen eigenen MCP-Server mit OAuth hinzu. Wähle bei der Anmeldung deinen Haushalt und erlaube bei Bedarf den Import." :
        "Add a custom MCP server with OAuth in ChatGPT. Choose your household and optionally allow imports."}</p>
      <code className="break-all rounded bg-muted p-3">{url}</code>
      <Button variant="outline" onClick={async () => {
        try { await navigator.clipboard.writeText(url); toast.success(de ? "Kopiert" : "Copied") }
        catch { toast.error(de ? "Bitte URL markieren und kopieren." : "Select and copy the URL.") }
      }}>{de ? "Server-URL kopieren" : "Copy server URL"}</Button>
      <p className="text-muted-foreground">{de ? "Fotos liest die KI im Chat. HomeTrack erhält nur Messdaten. Prüfe besonders Aufnahmedatum, Einheit und Nachkommastellen." :
        "The AI reads photos in chat. HomeTrack receives only readings. Check capture dates, units and decimal places."}</p>
      <details>
        <summary className="cursor-pointer py-2 font-medium">{de ? "Fotoarchiv importieren" : "Import a photo archive"}</summary>
        <p className="my-2">{de ? "Lade Originaldateien als ZIP in eine Chat-Sitzung mit Dateianalyse. Bei einzeln hochgeladenen Bildern kann das Aufnahmedatum fehlen. Eine Vorschau gilt eine Stunde." :
          "Upload a ZIP with originals to a chat with file analysis. Individual image uploads may lose capture dates. A preview is valid for one hour."}</p>
        <p className="my-3 rounded bg-muted p-3">{prompt}</p>
        <Button type="button" variant="outline" onClick={async () => {
          try { await navigator.clipboard.writeText(prompt); toast.success(de ? "Kopiert" : "Copied") }
          catch { toast.error(de ? "Bitte Text markieren und kopieren." : "Select and copy the text.") }
        }}>{de ? "Importanweisung kopieren" : "Copy import instructions"}</Button>
      </details>
      {connections === null ? (de ? "Laden fehlgeschlagen" : "Loading failed") : connections?.length === 0 ?
        (de ? "Keine aktiven Verbindungen" : "No active connections") : connections?.map(c =>
        <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div><strong>{c.name}</strong><p>{c.can_import ? (de ? "Lesen und Import" : "Read and import") : (de ? "Nur lesen" : "Read only")} · {de ? "bis" : "until"} {formatDate(c.until)}</p></div>
          <Button variant="outline" onClick={async () => {
            try { await revokeMcp(c.id); setConnections(rows => rows?.filter(v => v.id !== c.id)) }
            catch { toast.error(de ? "Widerruf fehlgeschlagen" : "Could not revoke access") }
          }}>{de ? "Widerrufen" : "Revoke"}</Button>
        </div>)}
    </CardContent>
  </Card>
}
