/** Une modification annulable : son libellé et l'opération inverse. */
export interface UndoableChange {
  readonly label: string;
  readonly authorId: string;
  readonly undo: () => Promise<void>;
}

type Listener = (last: UndoableChange | null) => void;

/**
 * Dernière modification faite sur ce téléphone, pour « Annuler ».
 * Une seule profondeur : on annule la dernière action, pas tout l'historique.
 */
export class ChangeHistory {
  private last: UndoableChange | null = null;
  private readonly listeners = new Set<Listener>();

  public record(change: UndoableChange): void {
    this.last = change;
    this.emit();
  }

  public peek(): UndoableChange | null {
    return this.last;
  }

  public async undoLast(): Promise<UndoableChange | null> {
    const change = this.last;
    if (change === null) return null;
    this.last = null;
    this.emit();
    await change.undo();
    return change;
  }

  public clear(): void {
    this.last = null;
    this.emit();
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.last);
  }
}
