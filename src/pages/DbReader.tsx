import { useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const TABLE_CANDIDATES = [
  "profiles",
  "users",
  "posts",
  "messages",
  "comments",
  "scores",
  "leaderboard",
  "settings",
  "items",
  "orders",
  "events",
  "logs",
  "sessions",
  "games",
  "players",
] as const;

const DbReader = () => {
  const [projectUrl, setProjectUrl] = useState("");
  const [anonKey, setAnonKey] = useState("");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);

  const canLoad = useMemo(() => projectUrl.trim().length > 0 && anonKey.trim().length > 0, [projectUrl, anonKey]);

  const readDatabase = async () => {
    setLoading(true);
    setOutput("Connecting...");

    try {
      const supabase = createClient(projectUrl.trim(), anonKey.trim());
      const found: Array<{ table: string; rows: unknown[] }> = [];

      for (const table of TABLE_CANDIDATES) {
        const { data, error } = await supabase.from(table).select("*").limit(5);

        if (!error && data && data.length > 0) {
          found.push({ table, rows: data });
        }
      }

      if (found.length === 0) {
        setOutput(
          [
            "Could not find readable rows in common tables with this anon key.",
            "",
            "This usually means one of:",
            "• Your tables have different names",
            "• Row Level Security is blocking reads",
            "• There is no data yet",
            "",
            "Tip: add at least one table name to the TABLE_CANDIDATES list in src/pages/DbReader.tsx if you want to probe a specific table.",
          ].join("\n"),
        );
        return;
      }

      const pretty = found
        .map(({ table, rows }) => `Table: ${table}\n${JSON.stringify(rows, null, 2)}`)
        .join("\n\n----------------------\n\n");

      setOutput(pretty);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setOutput(`Failed to read database: ${message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Supabase DB Reader</CardTitle>
            <CardDescription>
              Enter a Supabase project URL + anon key to try reading public rows from common table names.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="project-url">Project URL</Label>
              <Input
                id="project-url"
                placeholder="https://YOUR-PROJECT.supabase.co"
                value={projectUrl}
                onChange={(event) => setProjectUrl(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="anon-key">Anon key</Label>
              <Input
                id="anon-key"
                placeholder="eyJhbGciOi..."
                value={anonKey}
                onChange={(event) => setAnonKey(event.target.value)}
              />
            </div>

            <Button onClick={readDatabase} disabled={!canLoad || loading}>
              {loading ? "Reading..." : "Read Database"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Shows the rows that are readable by the provided anon key.</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea value={output} readOnly className="min-h-[360px] font-mono text-xs" />
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default DbReader;
