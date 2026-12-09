/* Zugang zum Datenspeicher.
 *
 * Beide Werte sind öffentlich gedacht: die Projekt-Adresse und der „anon"-
 * Schlüssel stehen bei jeder Supabase-Seite im Quelltext. Geschützt wird
 * nicht durch Geheimhalten, sondern durch die Anmeldung und die Regeln in
 * der Datenbank (RLS) – dort steht, dass jeder nur seine eigenen Zeilen
 * sieht. Der `service_role`-Schlüssel gehört NIE hierher.
 *
 * Im Claude-Artifact wird diese Datei gar nicht geladen; dort kommt die
 * Datenbank von Claude selbst.
 */
window.MIXBRAIN_SUPABASE = {
  url: 'https://bqiggdmojjjrqedgsrgo.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJxaWdnZG1vampqcnFlZGdzcmdvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NDcwNjQsImV4cCI6MjExMjQyMzA2NH0.3qXgjT9sMFP2fDA0LVbN2GTwiCrauvDidCk_O-ikDZU'
};
