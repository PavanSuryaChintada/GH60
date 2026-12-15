import { useEffect, useRef, useState } from 'react'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import { HEX } from '../lib/colors'
import { corridorLine } from '../lib/geo'
import { CorridorDiagram, type MapLayers } from './CorridorDiagram'

// Muted, labels only, no API key. Everything meaningful is our own GeoJSON on top.
// (CARTO's labels-only tiles now return an "API key required" watermark.)
const TILES = ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}']
const TILE_TIMEOUT_MS = 8000

function canUseWebGL(): boolean {
  if (typeof window === 'undefined' || !('WebGLRenderingContext' in window)) return false
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch { return false }
}

function geojson(layers: MapLayers) {
  return {
    corridor: {
      type: 'Feature' as const, properties: {},
      geometry: { type: 'LineString' as const, coordinates: corridorLine(layers.anchors) },
    },
    routes: {
      type: 'FeatureCollection' as const,
      features: layers.routes.map((r) => ({
        type: 'Feature' as const, properties: { kind: r.kind },
        geometry: { type: 'LineString' as const, coordinates: r.coords },
      })),
    },
  }
}

/** MapLibre when tiles and WebGL are available; on any failure the corridor
 *  diagram with the same layers. A demo that dies because a tile server timed
 *  out is a lost submission, so the fallback is the first thing built. */
export function MapView({ layers }: { layers: MapLayers }) {
  const [failed, setFailedState] = useState(() => !canUseWebGL() || !navigator.onLine)
  const setFailed = (why: unknown) => { console.warn('GH60 map: falling back to the corridor diagram:', why); setFailedState(true) }
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const markers = useRef<Marker[]>([])
  const lib = useRef<typeof import('maplibre-gl') | null>(null)
  const latest = useRef(layers)
  latest.current = layers
  const ready = layers.anchors.length > 0 // bounds need the corridor

  // create the map once the corridor is known
  useEffect(() => {
    if (failed || !ready) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    ;(async () => {
      try {
        const [ml, worker] = await Promise.all([
          import('maplibre-gl'),
          // MapLibre 6 locates its worker relative to its own module, which a
          // bundle breaks; emit the worker as an asset and point at it
          import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
          import('maplibre-gl/dist/maplibre-gl.css'),
        ])
        if (cancelled || !el.current) return
        ml.setWorkerUrl(worker.default)
        lib.current = ml
        const pts = latest.current.anchors.map((a) => [a.lon, a.lat] as [number, number])
        const bounds = pts.reduce((b, p) => b.extend(p), new ml.LngLatBounds(pts[0], pts[0]))
        const m = new ml.Map({
          container: el.current,
          bounds,
          fitBoundsOptions: { padding: 40 },
          attributionControl: { compact: false },
          dragRotate: false,
          pitchWithRotate: false,
          style: {
            version: 8,
            sources: {
              base: { type: 'raster', tiles: TILES, tileSize: 256, maxzoom: 16, attribution: 'Labels © Esri, HERE, Garmin, © OpenStreetMap contributors' },
              corridor: { type: 'geojson', data: geojson(latest.current).corridor },
              routes: { type: 'geojson', data: geojson(latest.current).routes },
            },
            layers: [
              { id: 'paper', type: 'background', paint: { 'background-color': HEX.paper } },
              { id: 'base', type: 'raster', source: 'base' },
              { id: 'corridor', type: 'line', source: 'corridor', paint: { 'line-color': HEX.ink3, 'line-width': 3 }, layout: { 'line-join': 'round' } },
              { id: 'baseline', type: 'line', source: 'routes', filter: ['==', ['get', 'kind'], 'baseline'], paint: { 'line-color': HEX.baseline, 'line-width': 2, 'line-dasharray': [2, 1.5] } },
              { id: 'transfer', type: 'line', source: 'routes', filter: ['==', ['get', 'kind'], 'transfer'], paint: { 'line-color': HEX.outside, 'line-width': 2, 'line-dasharray': [2, 1.5] } },
              { id: 'chosen', type: 'line', source: 'routes', filter: ['==', ['get', 'kind'], 'chosen'], paint: { 'line-color': HEX.chosen, 'line-width': 2 }, layout: { 'line-join': 'round' } },
            ],
          },
        })
        map.current = m
        m.on('error', (e) => setFailed(e.error ?? e))
        timer = setTimeout(() => { if (!m.areTilesLoaded()) setFailed('tiles not loaded in time') }, TILE_TIMEOUT_MS)
        m.on('idle', () => clearTimeout(timer))
        m.on('load', () => draw())
        draw() // markers need no style; don't make them wait for tiles
      } catch (e) {
        setFailed(e)
      }
    })()
    return () => {
      cancelled = true
      clearTimeout(timer)
      markers.current.forEach((mk) => mk.remove())
      markers.current = []
      map.current?.remove()
      map.current = null
    }
  }, [failed, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  function draw() {
    const m = map.current
    const ml = lib.current
    if (!m || !ml) return
    if (m.isStyleLoaded()) { // before that, the style's own sources already hold this data
      const g = geojson(latest.current)
      ;(m.getSource('corridor') as import('maplibre-gl').GeoJSONSource | undefined)?.setData(g.corridor)
      ;(m.getSource('routes') as import('maplibre-gl').GeoJSONSource | undefined)?.setData(g.routes)
    }
    markers.current.forEach((mk) => mk.remove())
    markers.current = latest.current.facilities.map((f) => {
      const d = document.createElement('div')
      const tone = f.fill === 'complete' ? HEX.within : f.fill === 'partial' ? HEX.marginal : null
      d.style.cssText = `width:8px;height:8px;box-sizing:border-box;border:1px solid ${tone ?? HEX.ink3};background:${tone ?? HEX.paper}`
      d.title = f.name
      return new ml.Marker({ element: d }).setLngLat([f.lon, f.lat]).addTo(m)
    })
    const crash = latest.current.crash
    if (crash) {
      const d = document.createElement('div')
      d.style.cssText = `width:10px;height:10px;box-sizing:border-box;border:1px solid ${HEX.paper};background:${HEX.outside}`
      d.title = 'Crash'
      markers.current.push(new ml.Marker({ element: d }).setLngLat(crash).addTo(m))
    }
    for (const l of latest.current.labels ?? []) {
      const d = document.createElement('div')
      d.textContent = l.text
      d.style.cssText = `font:11px 'IBM Plex Sans',sans-serif;color:#57534E;white-space:nowrap;background:#FFFFFF;padding:0 2px`
      const al = l.place === 'above-left'
      markers.current.push(new ml.Marker({ element: d, anchor: al ? 'bottom-right' : 'left', offset: al ? [-6, -6] : [8, 0] }).setLngLat(l.at).addTo(m))
    }
  }

  useEffect(() => { draw() }) // redraw on every new set of layers; cheap

  return (
    <>
      <div className="screen-only h-full w-full">
        {failed
          ? <CorridorDiagram layers={layers} />
          : <div ref={el} className="h-full w-full" aria-label="Map of the corridor, facilities, crash point and routes" role="img" />}
      </div>
      <div className="print-only"><CorridorDiagram layers={layers} height={260} /></div>
    </>
  )
}
