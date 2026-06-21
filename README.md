# Prode Manuchao

App web familiar para jugar al prode del Mundial 2026.

## Ejecutar local

```bash
python3 server.py
```

Abrir:

```text
http://127.0.0.1:8000
```

## Cómo jugar online

Para que cada celular comparta la misma tabla, la app debe ejecutarse en un servidor público. Todos deben entrar al mismo link público.

El servidor guarda los datos en `prode_manuchao.sqlite3`:

- jugadores
- partidos
- pronósticos
- resultados reales

La selección de jugador queda guardada solo en cada navegador.

## Deploy simple

En Render, usá el archivo `render.yaml`. Crea un Web Service Python con un disco persistente en `/var/data`.

En cualquier otro hosting que soporte Python:

```bash
HOST=0.0.0.0 python3 server.py
```

El servidor usa la variable `PORT` si el hosting la define.

## Administración

Manu aparece como administrador inicial. Desde la pestaña `Admin` puede:

- agregar, editar o eliminar jugadores
- hacer administrador a otro jugador
- agregar, editar o eliminar partidos
- cargar o corregir resultados
- exportar/importar respaldo JSON
