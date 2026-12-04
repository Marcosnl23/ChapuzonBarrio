# Cómo trabajo con IA en ChapuzónBarrio

1. **La spec manda.** La IA implementa lo que dice `specs/`, ni más ni menos. Si una regla no está en la spec, primero se discute y se escribe.
2. **Tests primero.** Cada criterio de aceptación tiene su test antes del código, y lo veo fallar.
3. **Reviso lo que genera.** No acepto una línea que no pueda explicar. Pruebo el sabotaje: si invierto una condición y ningún test falla, el test no vale.
4. **Nada de tocar tests para que pasen.** Si un test falla, se arregla el código o se discute la spec.
5. **Decisiones difíciles de revertir, en un ADR** (`docs/adr/`).
6. **Dejo constancia en el PR:** qué cambia, cómo lo he verificado y qué hizo la IA.
7. **Sin secretos en el repo.** La base de datos se configura con `DATABASE_URL`.
