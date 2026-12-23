"use client";

import { Tags } from "lucide-react";
import { useState } from "react";
import { setMark } from "@/app/actions";
import { CATEGORY_LABEL } from "@/lib/classify";
import { CATEGORIES, type Achievement } from "@/lib/types";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Select } from "./ui/field";
import { useAction } from "./use-action";

/** Permite corrigir o tipo estimado e registrar se a conquista é perdível. */
export function ClassifyDialog({ a }: { a: Achievement }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState(a.categoryOrigin === "user" ? a.category : "");
  const [missable, setMissable] = useState(a.missableOrigin === "user" ? String(a.missable) : "");
  const [pending, run] = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Tags /> Classificar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="display pr-10 text-lg">Classificar “{a.name}”</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-ink-2">
          Só você vê. A conquista muda de grupo no roteiro.
        </DialogDescription>
        <form
          className="mt-5 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => setMark({ appId: a.appId, apiName: a.apiName, category: category || null, missable: missable === "" ? null : missable === "true" }),
              () => setOpen(false),
            );
          }}
        >
          <label className="grid gap-1.5 text-sm">
            Tipo
            <Select value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
              <option value="">Automático</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </Select>
          </label>
          <label className="grid gap-1.5 text-sm">
            É perdível?
            <Select value={missable} onChange={(e) => setMissable(e.target.value)}>
              <option value="">Não sei</option>
              <option value="true">Sim, pode ser perdida</option>
              <option value="false">Não, dá para fazer a qualquer momento</option>
            </Select>
          </label>
          <Button type="submit" variant="primary" disabled={pending}>
            Salvar classificação
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
