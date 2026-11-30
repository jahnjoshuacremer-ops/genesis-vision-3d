import * as React from "react"
import { motion, useInView, useReducedMotion } from "framer-motion"
import { addPropertyControls, ControlType } from "framer"

const THREE_URL = "https://esm.sh/three@0.170.0"

/**
* Genesis – Vision der Startseite (Framer-Code-Komponente)
* Marke: Genesis Brand Book 2.0 (Glas). Lime nur Hauptaktion, Status „erledigt“, Auslöser.
*
* @framerSupportedLayoutWidth any-prefer-fixed
* @framerSupportedLayoutHeight auto
* @framerIntrinsicWidth 1440
*/

const LIME = "#A8EB4F"
const INK = "#080808"
const ORANGE = "#E8613C"
const EASE = [0.2, 0.7, 0.2, 1]
const C30 = Math.cos(Math.PI / 6)
const MARK = "M146 852C165 854 185 858 204 860C243 863 281 859 320 853C338 850 356 840 374 839C389 839 410 850 425 853C479 864 536 864 590 849C754 803 868 643 854 472C850 425 835 372 804 335C786 314 761 299 735 290C619 245 497 313 406 382C461 284 594 204 706 201C777 200 839 215 902 249C915 257 931 265 941 276C953 290 959 309 965 326C981 370 995 416 997 463C998 495 999 527 995 558C962 821 736 1014 471 999C349 992 231 939 146 852ZM408 9C370 49 334 93 310 144C303 158 298 172 293 186C289 195 287 206 282 214C277 221 269 227 263 233C253 243 244 253 235 263C191 312 161 373 148 438C136 500 142 569 167 627C178 652 200 695 222 711C237 722 269 725 288 725C398 727 473 670 545 594C511 684 425 766 333 795C265 817 201 817 133 794C116 788 98 783 85 772C76 764 70 752 65 741C43 701 25 659 16 614C4 556 -2 505 5 444C29 231 198 49 408 9ZM357 168C364 149 374 134 385 117C410 79 438 44 475 16C481 11 487 4 495 2C509 -2 534 2 549 3C669 12 816 87 885 187C819 162 764 149 692 154C671 155 650 164 629 163C608 162 588 150 566 147C516 140 468 138 418 150C398 154 378 162 357 168Z"

/* ---------- 3D-Viewer für die Tripo-Modelle (three.js) ----------
 Lädt eine GLB-Datei, stellt sie isometrisch ins Studiolicht,
 lässt sie leicht schweben und der Maus folgen. Rendert nur, wenn sichtbar. */
let threeLib = null
function loadThree() {
  if (!threeLib)
    threeLib = Promise.all([
      import(/* @vite-ignore */ THREE_URL),
      import(/* @vite-ignore */ THREE_URL + "/examples/jsm/loaders/GLTFLoader.js"),
      import(/* @vite-ignore */ THREE_URL + "/examples/jsm/environments/RoomEnvironment.js"),
    ]).then(([T, G, R]) => ({ T, GLTFLoader: G.GLTFLoader, RoomEnvironment: R.RoomEnvironment }))
  return threeLib
}

function ModelView({ src, dark = false, yaw = 0, elevation = 30, zoom = 1, sway = 0.14, float = 0.02, className = "", style = {}, onReady }) {
  const host = React.useRef(null)
  const reduce = useReducedMotion()
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => {
    if (!src || !host.current) return
    let alive = true
    let raf = 0
    let cleanup = () => {}
    loadThree().then(({ T, GLTFLoader, RoomEnvironment }) => {
      if (!alive || !host.current) return
      const el = host.current
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.outputColorSpace = T.SRGBColorSpace
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = dark ? 1.05 : 1.15
      renderer.domElement.style.cssText = "width:100%;height:100%;display:block"
      el.appendChild(renderer.domElement)

      const scene = new T.Scene()
      const pmrem = new T.PMREMGenerator(renderer)
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
      const key = new T.DirectionalLight(0xffffff, dark ? 2.2 : 1.6)
      key.position.set(-2, 4, 2.5)
      scene.add(key)
      const rim = new T.DirectionalLight(0xdfe6ec, dark ? 1.4 : 0.6)
      rim.position.set(3, 1.5, -3)
      scene.add(rim)

      // weicher Kontaktschatten
      const sc = document.createElement("canvas")
      sc.width = sc.height = 256
      const g = sc.getContext("2d")
      const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128)
      grd.addColorStop(0, `rgba(0,0,0,${dark ? 0.7 : 0.32})`)
      grd.addColorStop(1, "rgba(0,0,0,0)")
      g.fillStyle = grd
      g.fillRect(0, 0, 256, 256)
      const shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }))
      shadow.rotation.x = -Math.PI / 2
      scene.add(shadow)

      const camera = new T.PerspectiveCamera(26, 1, 0.01, 100)
      const pivot = new T.Group()
      scene.add(pivot)

      let size = 1
      const frame = { r: 0.6, hy: 0.1 }
      new GLTFLoader().load(src, (gltf) => {
        if (!alive) return
        const m = gltf.scene
        const box = new T.Box3().setFromObject(m)
        const c = box.getCenter(new T.Vector3())
        const s = box.getSize(new T.Vector3())
        size = Math.max(s.x, s.y, s.z)
        m.position.sub(c)
        m.position.y += s.y / 2
        const k = 1 / size
        m.scale.setScalar(k)
        m.position.multiplyScalar(k)
        m.traverse((o) => {
          if (o.isMesh && o.material) {
            o.material.envMapIntensity = dark ? 0.9 : 1.1
            if (o.material.map) o.material.map.anisotropy = 8
          }
        })
        pivot.add(m)
        frame.r = 0.5 * Math.hypot(s.x * k, s.y * k, s.z * k)
        frame.hy = (s.y * k) / 2
        shadow.scale.set(s.x * k * 1.5, s.z * k * 1.5, 1)
        shadow.position.y = 0.001
        setReady(true)
        onReady && onReady()
      })

      const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
      const onMove = (e) => {
        const r = el.getBoundingClientRect()
        pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2
        pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2
      }
      window.addEventListener("pointermove", onMove, { passive: true })

      const fit = () => {
        const w = el.clientWidth || 1
        const h = el.clientHeight || 1
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      const ro = new ResizeObserver(fit)
      ro.observe(el)
      fit()

      let visible = true
      const io = new IntersectionObserver((en) => {
        visible = en[0].isIntersecting
        if (visible && !raf) raf = requestAnimationFrame(tick)
      })
      io.observe(el)

      const t0 = performance.now()
      function tick(now) {
        raf = 0
        const t = (now - t0) / 1000
        pointer.x += (pointer.tx - pointer.x) * 0.05
        pointer.y += (pointer.ty - pointer.y) * 0.05
        const intro = reduce ? 1 : Math.min(1, t / 1.4)
        const e = 1 - Math.pow(1 - intro, 3)
        const motion = reduce ? 0 : 1
        pivot.rotation.y = ((Number(yaw) * Math.PI) / 180) + (Math.sin(t * 0.22) * sway + pointer.x * 0.22) * motion
        pivot.position.y = (Math.sin(t * 0.7) * float) * motion - (1 - e) * 0.12
        pivot.scale.setScalar(0.94 + 0.06 * e)
        const el2 = ((Number(elevation) + pointer.y * -4 * motion) * Math.PI) / 180
        const dist = (frame.r / Math.sin((camera.fov * Math.PI) / 360)) * 1.02 / (Number(zoom) || 1) / Math.min(1, camera.aspect * 1.1)
        camera.position.set(Math.cos(el2) * dist * 0.7071, Math.sin(el2) * dist + frame.hy, Math.cos(el2) * dist * 0.7071)
        camera.lookAt(0, frame.hy, 0)
        renderer.render(scene, camera)
        if (alive && visible && !reduce) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)

      cleanup = () => {
        cancelAnimationFrame(raf)
        io.disconnect()
        ro.disconnect()
        window.removeEventListener("pointermove", onMove)
        renderer.dispose()
        pmrem.dispose()
        renderer.domElement.remove()
      }
    })
    return () => {
      alive = false
      cleanup()
    }
  }, [src, dark, yaw, elevation, zoom])
  return (
    <div ref={host} className={className} style={{ position: "relative", opacity: ready ? 1 : 0, transition: "opacity .6s cubic-bezier(.2,.7,.2,1)", ...style }} />
  )
}

/* ---------- Isometrie ---------- */
function makeIso(s, ox, oy) {
  const p = (x, y, z = 0) => [ox + (x - y) * C30 * s, oy + (x + y) * 0.5 * s - z * s]
  const f = (n) => n.toFixed(1)
  const pts = (arr) => arr.map((a) => p(a[0], a[1], a[2]).map(f).join(",")).join(" ")
  const d = (arr) => arr.map((a, i) => (i ? "L" : "M") + p(a[0], a[1], a[2]).map(f).join(" ")).join(" ")
  const box = (x, y, z, w, dp, h) => ({
    top: pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + dp, z + h], [x, y + dp, z + h]]),
    left: pts([[x, y + dp, z + h], [x + w, y + dp, z + h], [x + w, y + dp, z], [x, y + dp, z]]),
    right: pts([[x + w, y, z + h], [x + w, y + dp, z + h], [x + w, y + dp, z], [x + w, y, z]]),
  })
  // Ebene in Höhe z: 40 Einheiten = 1 Raster-Einheit
  const plane = (x, y, z) => {
    const o = p(x, y, z)
    const k = s / 40
    return `matrix(${(C30 * k).toFixed(4)} ${(0.5 * k).toFixed(4)} ${(-C30 * k).toFixed(4)} ${(0.5 * k).toFixed(4)} ${f(o[0])} ${f(o[1])})`
  }
  return { p, pts, d, box, plane, s }
}

function useOn(amount = 0.3) {
  const ref = React.useRef(null)
  const inView = useInView(ref, { once: true, amount })
  const reduce = useReducedMotion()
  return [ref, inView || !!reduce, !!reduce]
}

/* ---------- Text, der Zeichen für Zeichen aus der Unschärfe kommt ---------- */
function Reveal({ text, delay = 0, on = true, className = "" }) {
  const reduce = useReducedMotion()
  const words = text.split(" ")
  let i = 0
  return (
    <span className={className}>
      {words.map((w, wi) => (
        <React.Fragment key={wi}>
          <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>
            {Array.from(w).map((c, ci) => {
              const k = i++
              return (
                <motion.span
                  key={ci}
                  style={{ display: "inline-block" }}
                  initial={reduce ? false : { opacity: 0, filter: "blur(12px)", y: "0.12em" }}
                  animate={on ? { opacity: 1, filter: "blur(0px)", y: 0 } : undefined}
                  transition={{ duration: 0.5, delay: delay + k * 0.028, ease: EASE }}
                >
                  {c}
                </motion.span>
              )
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </span>
  )
}

function Up({ children, on, d = 0, className = "", style = {} }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      style={style}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={on ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.4, delay: d, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

/* Fläche, deren Kante sich zeichnet und die sich danach füllt */
function F({ pts, fill, stroke = "rgba(8,8,8,.5)", on, d = 0, sw = 1, dash }) {
  const reduce = useReducedMotion()
  return (
    <motion.polygon
      points={pts}
      fill={fill}
      stroke={stroke}
      strokeWidth={sw}
      strokeLinejoin="round"
      strokeDasharray={dash}
      initial={reduce ? false : { pathLength: 0, fillOpacity: 0 }}
      animate={on ? { pathLength: 1, fillOpacity: 1 } : undefined}
      transition={{ pathLength: { duration: 1, delay: d, ease: EASE }, fillOpacity: { duration: 0.4, delay: d + 0.5 } }}
    />
  )
}

function L({ d: path, on, dl = 0, stroke = "rgba(8,8,8,.5)", sw = 1, dur = 0.9 }) {
  const reduce = useReducedMotion()
  return (
    <motion.path
      d={path}
      fill="none"
      stroke={stroke}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={reduce ? false : { pathLength: 0 }}
      animate={on ? { pathLength: 1 } : undefined}
      transition={{ duration: dur, delay: dl, ease: EASE }}
    />
  )
}

function LBox({ I, x, y, z, w, d, h, on, dl = 0, top = "#FFFFFF", left = "#EEF0F2", right = "#E2E5E8" }) {
  const b = I.box(x, y, z, w, d, h)
  return (
    <g>
      <F pts={b.left} fill={left} on={on} d={dl} />
      <F pts={b.right} fill={right} on={on} d={dl} />
      <F pts={b.top} fill={top} on={on} d={dl} />
    </g>
  )
}

/* Grauer Fleck mit Punktraster auf einer Oberseite */
function Spot({ I, x, y, z, on, dl = 0, r = 16 }) {
  const reduce = useReducedMotion()
  const dots = []
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dots.push(<circle key={a + "" + b} cx={a * 7} cy={b * 7} r={2.4} fill={INK} />)
  return (
    <motion.g
      transform={I.plane(x, y, z)}
      initial={reduce ? false : { opacity: 0 }}
      animate={on ? { opacity: 1 } : undefined}
      transition={{ duration: 0.4, delay: dl }}
    >
      <circle r={r} fill="#C7CCD1" opacity={0.8} />
      <g opacity={0.75}>{dots}</g>
    </motion.g>
  )
}

/* ---------- Hero-Szene: Satz oben, Workflow unten ---------- */
function legsFrames(I, legs, z, start, speed = 52, pause = 0.5) {
  const fr = []
  let t = start
  const ends = []
  const starts = []
  const p0 = I.p(legs[0][0][0], legs[0][0][1], z)
  if (start > 0) fr.push({ p: p0, o: 0, t: 0 })
  legs.forEach((leg) => {
    const P = leg.map((q) => I.p(q[0], q[1], z))
    starts.push(t)
    fr.push({ p: P[0], o: 0, t })
    t += 0.08
    fr.push({ p: P[0], o: 1, t })
    for (let k = 1; k < P.length; k++) {
      t += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]) / speed
      fr.push({ p: P[k], o: 1, t })
    }
    t += 0.08
    fr.push({ p: P[P.length - 1], o: 0, t })
    ends.push(t)
    t += pause
  })
  return { fr, ends, starts, end: t }
}
function toAnim(fr, cycle) {
  const all = fr.slice()
  all.push({ p: all[all.length - 1].p, o: 0, t: cycle })
  return {
    cx: all.map((q) => q.p[0]),
    cy: all.map((q) => q.p[1]),
    opacity: all.map((q) => q.o),
    times: all.map((q) => q.t / cycle),
  }
}

function HeroScene() {
  const reduce = useReducedMotion()
  const I = React.useMemo(() => makeIso(44, 330, 178), [])
  const Z = 0.6
  const ZP = 4.4
  const BH = 0.55
  const steps = [
    { x: 1.6, y: 3.5, label: "FORMULAR" },
    { x: 4.4, y: 3.5, label: "EINORDNEN" },
    { x: 7.0, y: 3.5, label: "TEAM?" },
    { x: 9.6, y: 1.8, label: "VERTRIEB" },
    { x: 9.6, y: 5.2, label: "TICKET" },
  ]
  const legs = [
    [[2.3, 3.5], [3.7, 3.5]],
    [[5.1, 3.5], [6.3, 3.5]],
    [[7.7, 3.5], [8.3, 3.5], [8.3, 1.8], [8.9, 1.8]],
  ]
  const branch = [[[7.7, 3.5], [8.3, 3.5], [8.3, 5.2], [8.9, 5.2]]]
  const M = legsFrames(I, legs, Z, 0.45)
  const B = legsFrames(I, branch, Z, M.starts[2] + 0.35)
  const cycle = Math.max(M.end, B.end) + 1.8
  const dotA = toAnim(M.fr, cycle)
  const dotB = toAnim(B.fr, cycle)
  const arrive = [0.12, M.ends[0], M.ends[1], M.ends[2], B.ends[0]]
  const LOOP = 2.6

  // Bodenraster
  const grid = []
  for (let i = -3; i <= 14; i++) grid.push(I.d([[i, -3, 0], [i, 10, 0]]))
  for (let j = -3; j <= 10; j++) grid.push(I.d([[-3, j, 0], [14, j, 0]]))
  const slab = I.box(0, 0, 0, 11, 7, Z)
  const slabGrid = []
  for (let i = 1; i < 11; i++) slabGrid.push(I.d([[i, 0, Z], [i, 7, Z]]))
  for (let j = 1; j < 7; j++) slabGrid.push(I.d([[0, j, Z], [11, j, Z]]))
  const wire = (dz) => I.pts([[0.6, 0.9, dz], [10.4, 0.9, dz], [10.4, 6.1, dz], [0.6, 6.1, dz]])
  const draftLine = I.d([[2.3, 3.5, ZP], [3.7, 3.5, ZP]]) + " " + I.d([[5.1, 3.5, ZP], [6.3, 3.5, ZP]]) + " " + I.d([[7.7, 3.5, ZP], [8.3, 3.5, ZP], [8.3, 1.8, ZP], [8.9, 1.8, ZP]]) + " " + I.d([[8.3, 3.5, ZP], [8.3, 5.2, ZP], [8.9, 5.2, ZP]])
  const conn = [
    I.d([[2.3, 3.5, Z], [3.7, 3.5, Z]]),
    I.d([[5.1, 3.5, Z], [6.3, 3.5, Z]]),
    I.d([[7.7, 3.5, Z], [8.3, 3.5, Z], [8.3, 1.8, Z], [8.9, 1.8, Z]]),
    I.d([[8.3, 3.5, Z], [8.3, 5.2, Z], [8.9, 5.2, Z]]),
  ]
  const intro = (d, extra = {}) => ({
    initial: reduce ? false : { opacity: 0, ...extra },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay: d, ease: EASE },
  })

  return (
    <svg viewBox="0 0 820 640" width="100%" height="100%" style={{ display: "block", overflow: "visible" }} aria-hidden="true">
      <defs>
        <radialGradient id="gvFade" cx="48%" cy="58%" r="55%">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="gvMask">
          <rect x="-200" y="-100" width="1200" height="900" fill="url(#gvFade)" />
        </mask>
        <linearGradient id="gvTop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".17" />
          <stop offset="1" stopColor="#fff" stopOpacity=".04" />
        </linearGradient>
        <filter id="gvBlur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
      </defs>

      {/* Boden */}
      <motion.g mask="url(#gvMask)" {...intro(0)}>
        {grid.map((g, i) => (
          <path key={i} d={g} stroke="rgba(255,255,255,.05)" strokeWidth="1" fill="none" />
        ))}
        <polygon points={I.pts([[-1.3, -1.3, 0], [12.3, -1.3, 0], [12.3, 8.3, 0], [-1.3, 8.3, 0]])} fill="none" stroke="rgba(255,255,255,.16)" />
        <text transform={I.plane(-0.9, 9.0, 0)} fontSize="13" fill="rgba(255,255,255,.34)" fontFamily="JetBrains Mono, monospace" letterSpacing="2">
          ARBEITSFLÄCHE · GEHOSTET IN DER EU
        </text>
        <text transform={I.plane(12.6, -0.6, 0)} fontSize="13" fill="rgba(255,255,255,.28)" fontFamily="JetBrains Mono, monospace" letterSpacing="2">
          2.600+ APPS
        </text>
      </motion.g>

      {/* Schatten + Platte */}
      <motion.g {...intro(0.2, { y: 30 })}>
        <ellipse cx={I.p(5.5, 3.5)[0]} cy={I.p(5.5, 3.5)[1] + 30} rx="330" ry="150" fill="#000" opacity=".55" filter="url(#gvBlur)" />
        <polygon points={slab.left} fill="rgba(255,255,255,.07)" stroke="rgba(255,255,255,.22)" />
        <polygon points={slab.right} fill="rgba(255,255,255,.035)" stroke="rgba(255,255,255,.18)" />
        <polygon points={slab.top} fill="url(#gvTop)" stroke="rgba(255,255,255,.42)" />
        {slabGrid.map((g, i) => (
          <path key={i} d={g} stroke="rgba(255,255,255,.06)" fill="none" />
        ))}
        {[[0, 0], [11, 0], [11, 7], [0, 7]].map((c, i) => {
          const q = I.p(c[0], c[1], Z)
          return <circle key={i} cx={q[0]} cy={q[1]} r="2.2" fill="#fff" />
        })}
      </motion.g>

      {/* Verbindungen */}
      {conn.map((c, i) => (
        <motion.path
          key={i}
          d={c}
          fill="none"
          stroke="rgba(255,255,255,.55)"
          strokeWidth="1.4"
          strokeLinejoin="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7, delay: 1.7 + i * 0.15, ease: EASE }}
        />
      ))}

      {/* Fallende Linien vom Entwurf zu den Schritten */}
      <motion.g {...intro(1.2)}>
        {steps.map((st, i) => (
          <path key={i} className="gv-drop" d={I.d([[st.x, st.y, ZP], [st.x, st.y, Z + 0.3]])} stroke="rgba(255,255,255,.28)" strokeDasharray="3 5" fill="none" />
        ))}
      </motion.g>

      {/* Schritte */}
      {steps.map((st, i) => {
        const b = I.box(st.x - 0.7, st.y - 0.7, Z, 1.4, 1.4, BH)
        const dots = []
        if (i > 0) for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) dots.push(<circle key={a * 3 + c} cx={8 + a * 12} cy={8 + c * 12} r="1.7" fill="rgba(255,255,255,.8)" />)
        return (
          <motion.g key={i} {...intro(1.0 + i * 0.12, { y: -26 })}>
            <polygon points={b.left} fill="rgba(255,255,255,.10)" stroke="rgba(255,255,255,.3)" />
            <polygon points={b.right} fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.26)" />
            <polygon points={b.top} fill="rgba(30,34,38,.92)" stroke="rgba(255,255,255,.7)" />
            <polygon points={b.top} fill="rgba(255,255,255,.1)" />
            {i === 0 ? (
              <g transform={I.plane(st.x - 0.36, st.y - 0.36, Z + BH)}>
                <rect width="29" height="29" rx="7" fill={LIME} />
                <path d="M16.5 5.5 L8.5 16 H14 L12.5 23.5 L20.5 13 H15 Z" fill={INK} />
              </g>
            ) : (
              <g transform={I.plane(st.x - 0.5, st.y - 0.5, Z + BH)}>{dots}</g>
            )}
            <text transform={I.plane(st.x - 0.7, st.y + 1.15, Z)} fontSize="10.5" fill="rgba(255,255,255,.55)" fontFamily="JetBrains Mono, monospace" letterSpacing="1.5">
              {st.label}
            </text>
          </motion.g>
        )
      })}

      {/* Datenpunkte */}
      {!reduce && (
        <>
          <motion.circle r="4.2" fill={LIME} initial={{ opacity: 0, cx: dotA.cx[0], cy: dotA.cy[0] }} animate={{ cx: dotA.cx, cy: dotA.cy, opacity: dotA.opacity }} transition={{ duration: cycle, times: dotA.times, ease: "linear", repeat: Infinity, delay: LOOP }} />
          <motion.circle r="4.2" fill={LIME} initial={{ opacity: 0, cx: dotB.cx[0], cy: dotB.cy[0] }} animate={{ cx: dotB.cx, cy: dotB.cy, opacity: dotB.opacity }} transition={{ duration: cycle, times: dotB.times, ease: "linear", repeat: Infinity, delay: LOOP }} />
        </>
      )}

      {/* Erledigt-Haken */}
      {steps.map((st, i) => {
        const q = I.p(st.x + 0.7, st.y - 0.7, Z + BH)
        const a = arrive[i] / cycle
        const a2 = (arrive[i] + 0.18) / cycle
        return (
          <motion.g
            key={i}
            transform={`translate(${(q[0] + 2).toFixed(1)} ${(q[1] - 12).toFixed(1)})`}
            initial={{ opacity: reduce ? 1 : 0 }}
            animate={reduce ? undefined : { opacity: [0, 0, 1, 1, 0] }}
            transition={{ duration: cycle, times: [0, a, a2, (cycle - 0.45) / cycle, 1], repeat: Infinity, delay: LOOP, ease: "linear" }}
          >
            <circle r="8.5" fill={LIME} />
            <path d="M-3.6 0.2 L-1 2.8 L3.8 -2.4" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </motion.g>
        )
      })}

      {/* KI-Entwurf schwebt darüber */}
      <motion.g {...intro(0.7)}>
        <motion.g animate={reduce ? undefined : { y: [0, -7, 0] }} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}>
          <polygon points={wire(ZP)} fill="rgba(255,255,255,.035)" stroke="rgba(255,255,255,.5)" />
          {[[0.6, 0.9], [10.4, 0.9], [10.4, 6.1], [0.6, 6.1]].map((c, i) => {
            const q = I.p(c[0], c[1], ZP)
            return <circle key={i} cx={q[0]} cy={q[1]} r="2" fill="#fff" />
          })}
          {steps.map((st, i) => (
            <polygon key={i} points={I.pts([[st.x - 0.7, st.y - 0.7, ZP], [st.x + 0.7, st.y - 0.7, ZP], [st.x + 0.7, st.y + 0.7, ZP], [st.x - 0.7, st.y + 0.7, ZP]])} fill="none" stroke="rgba(255,255,255,.38)" strokeDasharray="3 4" />
          ))}
          <text transform={I.plane(0.95, 1.55, ZP)} fontSize="12" fill="rgba(255,255,255,.8)" fontFamily="JetBrains Mono, monospace" letterSpacing="2.4">
            KI-ENTWURF
          </text>
          <text transform={I.plane(3.2, 1.55, ZP)} fontSize="10.5" fill="rgba(255,255,255,.45)" fontFamily="JetBrains Mono, monospace" letterSpacing="1.6">
            · AUS IHREM SATZ
          </text>
        </motion.g>
      </motion.g>
    </svg>
  )
}

/* ---------- Illustrationen für „So arbeitet Genesis“ ---------- */
function Ill1({ on }) {
  const I = makeIso(17, 112, 112)
  const blocks = [[0.4, 0.5], [2.4, 1.4], [4.3, 2.3]]
  return (
    <svg viewBox="0 0 240 220">
      {blocks.map((b, i) => (
        <LBox key={i} I={I} x={b[0]} y={b[1]} z={0} w={1.3} d={1.3} h={0.8} on={on} dl={0.5 + i * 0.12} />
      ))}
      <Spot I={I} x={4.95} y={2.95} z={0.8} on={on} dl={1.4} r={13} />
      {on &&
        blocks.map((b, i) => (
          <path key={i} className="gv-drop" d={I.d([[b[0] + 0.65, b[1] + 0.65, 5.2], [b[0] + 0.65, b[1] + 0.65, 0.8]])} stroke="rgba(8,8,8,.35)" strokeDasharray="2 4" fill="none" />
        ))}
      <F pts={I.pts([[0, 0, 5.2], [6, 0, 5.2], [6, 4, 5.2], [0, 4, 5.2]])} fill="rgba(255,255,255,.72)" on={on} d={0} />
      <L d={I.d([[0.7, 0.9, 5.2], [5.2, 0.9, 5.2]])} on={on} dl={0.6} stroke="rgba(8,8,8,.32)" sw={2.4} />
      <L d={I.d([[0.7, 1.8, 5.2], [4.4, 1.8, 5.2]])} on={on} dl={0.75} stroke="rgba(8,8,8,.32)" sw={2.4} />
      <L d={I.d([[0.7, 2.7, 5.2], [3.0, 2.7, 5.2]])} on={on} dl={0.9} stroke="rgba(8,8,8,.32)" sw={2.4} />
    </svg>
  )
}

function Ill2({ on }) {
  const I = makeIso(17, 92, 86)
  const path = I.d([[1.6, 0.8, 3.35], [3.8, 0.8, 3.35], [3.8, 0.8, 2.2]]) + " " + I.d([[3.8, 1.6, 1.85], [3.8, 4.3, 1.85], [3.8, 4.3, 0.7]])
  const run = I.d([[0.8, 0.8, 3.7], [1.6, 0.8, 3.35], [3.8, 0.8, 3.35], [3.8, 0.8, 2.2], [3.8, 1.6, 1.85], [3.8, 4.3, 1.85], [3.8, 4.3, 0.7]])
  return (
    <svg viewBox="0 0 240 220">
      <LBox I={I} x={0} y={0} z={3} w={1.6} d={1.6} h={0.7} on={on} dl={0.2} />
      <LBox I={I} x={3} y={0} z={1.5} w={1.6} d={1.6} h={0.7} on={on} dl={0.35} />
      <L d={path} on={on} dl={0.9} stroke="rgba(8,8,8,.6)" sw={1.2} />
      <LBox I={I} x={3} y={3.5} z={0} w={1.6} d={1.6} h={0.7} on={on} dl={0.5} />
      <Spot I={I} x={3.8} y={4.3} z={0.7} on={on} dl={1.3} r={14} />
      <F pts={I.pts([[-0.5, 2.6, 0], [2.2, 2.6, 0], [2.2, 5.6, 0], [-0.5, 5.6, 0]])} fill="rgba(8,8,8,.04)" stroke="rgba(8,8,8,.22)" on={on} d={0.1} dash="2 3" />
      {on && (
        <circle r="3" fill={INK}>
          <animateMotion dur="3.2s" repeatCount="indefinite" path={run} />
        </circle>
      )}
    </svg>
  )
}

function Ill3({ on }) {
  const I = makeIso(17, 120, 104)
  const reduce = useReducedMotion()
  const cubes = []
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) cubes.push([a * 1.0, b * 1.0])
  return (
    <svg viewBox="0 0 240 220">
      <LBox I={I} x={-0.3} y={-0.3} z={0} w={4} d={4} h={1.5} on={on} dl={0.2} />
      <Spot I={I} x={1.7} y={1.7} z={1.5} on={on} dl={1.2} r={20} />
      {cubes.map((c, i) => (
        <LBox key={i} I={I} x={c[0]} y={c[1]} z={4.2} w={0.55} d={0.55} h={0.4} on={on} dl={0.5 + i * 0.03} />
      ))}
      {on && !reduce &&
        [0, 1, 2].map((k) => (
          <motion.g key={k} initial={{ y: 0, opacity: 0 }} animate={{ y: [0, 0, 44], opacity: [0, 1, 0] }} transition={{ duration: 2.4, times: [0, 0.25, 1], repeat: Infinity, delay: 1.4 + k * 0.8, ease: "easeIn" }}>
            <LBox I={I} x={1.45} y={1.45} z={3.2} w={0.5} d={0.5} h={0.35} on={on} dl={0} />
          </motion.g>
        ))}
    </svg>
  )
}

function Ill4({ on }) {
  const I = makeIso(17, 120, 84)
  const reduce = useReducedMotion()
  const c = I.p(2, 2, 1.4)
  const rx = 98
  const ry = 36
  const ell = `M${c[0] - rx} ${c[1]} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0`
  return (
    <svg viewBox="0 0 240 220">
      <motion.path d={ell} fill="none" stroke="rgba(8,8,8,.28)" strokeDasharray="2 4" initial={reduce ? false : { opacity: 0 }} animate={on ? { opacity: 1 } : undefined} transition={{ delay: 1.2, duration: 0.4 }} />
      <LBox I={I} x={0} y={0} z={0} w={4} d={4} h={0.9} on={on} dl={0.2} />
      <L d={I.d([[2, 2, 0.9], [2, 2, 2.2]])} on={on} dl={0.8} stroke="rgba(8,8,8,.3)" />
      <motion.g animate={on && !reduce ? { y: [0, -4, 0] } : undefined} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}>
        <LBox I={I} x={1} y={1} z={2.2} w={2} d={2} h={0.5} on={on} dl={0.4} />
        <Spot I={I} x={2} y={2} z={2.7} on={on} dl={1.3} r={11} />
        <LBox I={I} x={1} y={1} z={3.6} w={2} d={2} h={0.5} on={on} dl={0.55} />
        <Spot I={I} x={2} y={2} z={4.1} on={on} dl={1.4} r={11} />
      </motion.g>
      {on &&
        [0, 1].map((k) => (
          <circle key={k} r="3" fill={INK}>
            <animateMotion dur="7s" begin={`${k * 3.5}s`} repeatCount="indefinite" path={ell} />
          </circle>
        ))}
    </svg>
  )
}

/* ---------- Diagramme ---------- */
function Heat({ on }) {
  const reduce = useReducedMotion()
  const cols = 30
  const rows = 7
  const cells = []
  const shades = [0.06, 0.14, 0.28, 0.5, 0.82]
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      const v = ((Math.sin(c * 1.7 + r * 2.3) + 1) / 2) * 0.55 + (r < 5 ? 0.3 : 0.02) + (c / cols) * 0.2
      const b = Math.max(0, Math.min(4, Math.floor(v * 4.2)))
      cells.push(
        <rect
          key={c + "-" + r}
          x={26 + c * 11}
          y={4 + r * 11}
          width="8"
          height="8"
          rx="2"
          fill={INK}
          style={{ opacity: on || reduce ? shades[b] : 0, transition: `opacity .4s ease ${reduce ? 0 : c * 30}ms` }}
        />
      )
    }
  const lab = { fontFamily: "JetBrains Mono, monospace", fontSize: 8.5, fill: "#8C8C8C" }
  return (
    <svg viewBox="0 0 360 100" width="100%">
      <text x="0" y="12" {...lab}>Mo</text>
      <text x="0" y="34" {...lab}>Mi</text>
      <text x="0" y="56" {...lab}>Fr</text>
      <text x="0" y="78" {...lab}>So</text>
      {cells}
      <text x="26" y="97" {...lab}>Jun</text>
      <text x="114" y="97" {...lab}>Aug</text>
      <text x="202" y="97" {...lab}>Okt</text>
      <text x="300" y="97" {...lab}>Nov</text>
    </svg>
  )
}

function Stream({ on }) {
  const reduce = useReducedMotion()
  const xs = [8, 128, 248, 368]
  const v = [1000, 130, 22, 4]
  const mid = 70
  const h = v.map((n) => 58 * Math.sqrt(n / 1000) + 2)
  const layer = (k) => {
    let d = `M${xs[0]} ${mid - h[0] * k}`
    for (let i = 0; i < 3; i++) d += ` C${xs[i] + 60} ${mid - h[i] * k} ${xs[i + 1] - 60} ${mid - h[i + 1] * k} ${xs[i + 1]} ${mid - h[i + 1] * k}`
    d += ` L${xs[3]} ${mid + h[3] * k}`
    for (let i = 3; i > 0; i--) d += ` C${xs[i] - 60} ${mid + h[i] * k} ${xs[i - 1] + 60} ${mid + h[i - 1] * k} ${xs[i - 1]} ${mid + h[i - 1] * k}`
    return d + " Z"
  }
  const pills = ["13 %", "2,2 %", "0,4 %"]
  const labels = ["Eingang", "Nach KI-Schritt", "Nach Logik", "Für Menschen"]
  return (
    <svg viewBox="0 0 380 160" width="100%">
      <motion.g initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }} animate={on ? { clipPath: "inset(0 0% 0 0)" } : undefined} transition={{ duration: 1.4, ease: EASE, delay: 0.3 }}>
        <path d={layer(1)} fill={INK} opacity=".1" />
        <path d={layer(0.68)} fill={INK} opacity=".16" />
        <path d={layer(0.36)} fill={INK} opacity=".3" />
      </motion.g>
      {xs.slice(1).map((x, i) => (
        <g key={i}>
          <line x1={x} x2={x} y1="6" y2="134" stroke="#fff" strokeWidth="1.5" />
          <motion.g initial={reduce ? false : { opacity: 0, scale: 0.8 }} animate={on ? { opacity: 1, scale: 1 } : undefined} transition={{ delay: 0.6 + i * 0.25, duration: 0.24 }} style={{ transformOrigin: `${x}px ${mid}px` }}>
            <rect x={x - 22} y={mid - 10} width="44" height="20" rx="10" fill={INK} />
            <text x={x} y={mid + 3.6} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#fff">
              {pills[i]}
            </text>
          </motion.g>
        </g>
      ))}
      {labels.map((t, i) => (
        <text key={i} x={i === 0 ? xs[0] : xs[i]} y="154" textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"} fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#8C8C8C">
          {t}
        </text>
      ))}
    </svg>
  )
}

function Arrow({ c = INK }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M3 11 L11 3 M5 3 H11 V9" stroke={c} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
function Mark({ size = 40, color = "#fff" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1000 1000" aria-label="Genesis">
      <path d={MARK} fill={color} fillRule="evenodd" />
    </svg>
  )
}

/* ---------- Vertrauensstreifen (nur belegte Fakten von nexonline.de) ---------- */
const TRUST = [
  { b: "Gehostet in der EU", s: "Workflows, Zugänge, Laufdaten", i: "M4 7h16v4H4zM4 13h16v4H4zM7 9h.01M7 15h.01" },
  { b: "AV-Vertrag", s: "Art. 28 DSGVO, zum Nachlesen", i: "M7 3h7l4 4v14H7zM14 3v4h4M10 13l2 2 3-4" },
  { b: "AES-256-GCM", s: "Eigener Schlüssel je Workspace", i: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" },
  { b: "2.600+ Integrationen", s: "HTTP und Webhooks für den Rest", i: "M9 7a3 3 0 1 0-3 3M15 17a3 3 0 1 0 3-3M8 10l8 4M12 4v4M12 16v4" },
]
function Trust() {
  const [ref, on] = useOn(0.4)
  return (
    <div className="gv-trust-band" ref={ref}>
      {TRUST.map((x, i) => (
        <Up key={i} on={on} d={i * 0.08} className="gv-tcard">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.8)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={x.i} />
          </svg>
          <div>
            <b>{x.b}</b>
            <span>{x.s}</span>
          </div>
        </Up>
      ))}
    </div>
  )
}

/* ---------- Scroll-Kapitel: die Arbeitsfläche erzählt den Ablauf ---------- */
const CHAPTERS = [
  { k: "01", t: "Beschreiben", p: "Sie schreiben in einem Satz, was passieren soll. Der KI-Builder setzt die Schritte auf die Arbeitsfläche und verbindet sie." },
  { k: "02", t: "Prüfen", p: "Ein Testlauf zeigt bei jedem Schritt, was hereinkam und was weiterging. Jeden Schritt können Sie ändern." },
  { k: "03", t: "Reparieren", p: "Hängt ein Schritt, sehen Sie sofort, welcher. Der KI-Builder schlägt die Reparatur vor, Sie übernehmen sie mit einem Klick." },
  { k: "04", t: "Einschalten", p: "Einschalten, fertig. Der Workflow läuft bei seinem Auslöser, und jeder Lauf steht mit seinen Daten im Verlauf." },
]
const NODES = [
  { x: 90, y: 200, n: "Neues Formular", ty: "AUSLÖSER", ic: "bolt" },
  { x: 230, y: 200, n: "Anfrage einordnen", ty: "KI", ic: "spark" },
  { x: 370, y: 200, n: "Welches Team?", ty: "LOGIK", ic: "branch" },
  { x: 520, y: 110, n: "Vertrieb informieren", ty: "AKTION", ic: "chat" },
  { x: 520, y: 290, n: "Ticket anlegen", ty: "AKTION", ic: "ticket" },
]
// Verbindungen als Bezier-Segmente [p0, c1, c2, p1]
const EDGES = [
  [[122, 200], [160, 200], [160, 200], [198, 200]],
  [[262, 200], [300, 200], [300, 200], [338, 200]],
  [[402, 200], [445, 200], [445, 110], [488, 110]],
  [[402, 200], [445, 200], [445, 290], [488, 290]],
]
const edgeD = (e) => `M${e[0][0]} ${e[0][1]} C${e[1][0]} ${e[1][1]} ${e[2][0]} ${e[2][1]} ${e[3][0]} ${e[3][1]}`
function bez(e, u) {
  const v = 1 - u
  const a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u
  return [a * e[0][0] + b * e[1][0] + c * e[2][0] + d * e[3][0], a * e[0][1] + b * e[1][1] + c * e[2][1] + d * e[3][1]]
}
// Position eines Datenpunkts auf einer Strecke aus Kanten, p in Sekunden
function along(path, p, seg = 0.75, gap = 0.2) {
  let t = p
  for (const i of path) {
    if (t < 0) return null
    if (t <= seg) return bez(EDGES[i], t / seg)
    t -= seg + gap
  }
  return null
}
function NodeIcon({ ic, x, y }) {
  const st = { fill: "none", stroke: "rgba(255,255,255,.9)", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }
  const g = `translate(${x - 12} ${y - 12})`
  if (ic === "bolt")
    return (
      <g transform={`translate(${x - 15} ${y - 15})`}>
        <rect width="30" height="30" rx="8" fill={LIME} />
        <path d="M17 5.5 L9 16.5 H14.5 L13 24.5 L21 13.5 H15.5 Z" fill={INK} />
      </g>
    )
  if (ic === "spark") return <path transform={g} d="M12 3 L13.8 9.2 L20 11 L13.8 12.8 L12 19 L10.2 12.8 L4 11 L10.2 9.2 Z" fill="rgba(255,255,255,.9)" />
  if (ic === "branch") return <path transform={g} {...st} d="M4 12h6M10 12l8-6M10 12l8 6M18 6h.01M18 18h.01" />
  if (ic === "chat") return <path transform={g} {...st} d="M4 6h16v10H10l-6 4z" />
  return <path transform={g} {...st} d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z" />
}

function Stage({ ch, t }) {
  const PROMPT = "Wenn ein Formular eingeht, ordne es ein und informiere das Team."
  // Schritte bauen sich nur im ersten Kapitel auf
  const build = ch === 0 ? t : 99
  const nodeOn = (i) => build > 1.9 + i * 0.32
  const edgeOn = (i) => build > 2.15 + i * 0.32
  // Zustand je Schritt: "" | "ok" | "err"
  const state = ["", "", "", "", ""]
  const dots = []
  const pills = ["", "", "", ""]
  let fix = 0 // 0 aus, 1 Fehler gezeigt, 2 übernommen
  if (ch === 1) {
    const p = t % 4.6
    const d = along([0, 1, 2], p - 0.3)
    if (d) dots.push(d)
    if (p > 0.2) state[0] = "ok"
    if (p > 1.1) (state[1] = "ok"), (pills[0] = "1 Eintrag")
    if (p > 2.05) (state[2] = "ok"), (pills[1] = "1 Eintrag")
    if (p > 3.0) (state[3] = "ok"), (pills[2] = "1 Eintrag"), (pills[3] = "0 Einträge")
  }
  if (ch === 2) {
    const p = t % 8
    const d = along([0, 1, 3], p - 0.3)
    if (d) dots.push(d)
    state[0] = p > 0.2 ? "ok" : ""
    if (p > 1.1) state[1] = "ok"
    if (p > 2.05) state[2] = "ok"
    if (p > 3.0) state[4] = "err"
    if (p > 3.4) fix = 1
    if (p > 5.4) (fix = 2), (state[4] = "ok")
  }
  if (ch === 3) {
    for (let k = 0; k < 3; k++) {
      const d = along([0, 1, k % 2 ? 3 : 2], ((t + k * 1.4) % 4.2) - 0.2)
      if (d) dots.push(d)
    }
    state.forEach((_, i) => (state[i] = "ok"))
  }
  const typed = ch === 0 ? PROMPT.slice(0, Math.max(0, Math.floor((t - 0.3) * 30))) : PROMPT
  const active = ch === 3 && t > 0.5
  const runs = [
    ["Lauf 1.286", "1,1 s"],
    ["Lauf 1.285", "1,4 s"],
    ["Lauf 1.284", "0,9 s"],
  ]
  return (
    <div className="gv-stage">
      <div className="gv-stage-top">
        <span className="gv-mono">Anfragen verteilen</span>
        <span className={"gv-toggle" + (active ? " on" : "")}>
          <i />
          <span className="gv-mono">{active ? "Aktiv" : "Inaktiv"}</span>
        </span>
      </div>
      <div className={"gv-prompt" + (ch === 0 ? " show" : "")}>
        <span className="sp">✦</span>
        <span>
          {typed}
          {ch === 0 && typed.length < PROMPT.length ? <i className="gv-caret" /> : null}
        </span>
      </div>
      <svg viewBox="0 0 640 420" className="gv-stage-svg" aria-hidden="true">
        {EDGES.map((e, i) => (
          <path key={i} d={edgeD(e)} fill="none" stroke="rgba(255,255,255,.32)" strokeWidth="1.5" pathLength={1} strokeDasharray="1" strokeDashoffset={edgeOn(i === 3 ? 2 : i) ? 0 : 1} style={{ transition: "stroke-dashoffset .5s cubic-bezier(.2,.7,.2,1)" }} />
        ))}
        {pills.map((tx, i) => {
          if (!tx) return null
          const m = bez(EDGES[i], 0.5)
          const w = tx.length * 5.6 + 14
          return (
            <g key={i} transform={`translate(${m[0]} ${m[1] + (i > 1 ? 0 : -16)})`}>
              <rect x={-w / 2} y="-9" width={w} height="18" rx="9" fill="#151A1E" stroke="rgba(255,255,255,.14)" />
              <text y="3.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="9" fill={tx.startsWith("0") ? "rgba(255,255,255,.4)" : "rgba(255,255,255,.85)"}>
                {tx}
              </text>
            </g>
          )
        })}
        {NODES.map((n, i) => {
          const on = nodeOn(i)
          const s = state[i]
          const stroke = s === "ok" ? LIME : s === "err" ? ORANGE : "rgba(255,255,255,.16)"
          return (
            <g key={i} style={{ opacity: on ? 1 : 0, transform: on ? "none" : "translateY(10px)", transformBox: "fill-box", transition: "opacity .4s, transform .4s cubic-bezier(.2,.7,.2,1)" }}>
              <rect x={n.x - 32} y={n.y - 32} width="64" height="64" rx="16" fill="#151A1E" stroke={stroke} strokeWidth={s ? 1.6 : 1} style={{ transition: "stroke .24s" }} />
              <NodeIcon ic={n.ic} x={n.x} y={n.y} />
              {s ? (
                <g transform={`translate(${n.x + 30} ${n.y - 30})`}>
                  <circle r="9" fill={s === "ok" ? LIME : ORANGE} />
                  {s === "ok" ? <path d="M-3.8 0.2 L-1.1 2.9 L3.9 -2.4" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M0 -4 V1 M0 3.6 V3.7" stroke={INK} strokeWidth="2" strokeLinecap="round" />}
                </g>
              ) : null}
              <text x={n.x} y={n.y + 52} textAnchor="middle" fontFamily="Archivo, sans-serif" fontSize="11.5" fontWeight="500" fill="rgba(255,255,255,.9)">
                {n.n}
              </text>
              <text x={n.x} y={n.y + 66} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="8.5" letterSpacing="1" fill="rgba(255,255,255,.42)">
                {n.ty}
              </text>
            </g>
          )
        })}
        {dots.map((d, i) => (
          <circle key={i} cx={d[0]} cy={d[1]} r="4.5" fill={LIME} />
        ))}
      </svg>
      <div className={"gv-ov gv-insp" + (ch === 1 && t % 4.6 > 1.3 ? " show" : "")}>
        <div className="gv-mono">Anfrage einordnen · Ausgabe</div>
        <pre>{`{\n  "team": "Vertrieb",\n  "dringend": false,\n  "sicherheit": 0.94\n}`}</pre>
      </div>
      <div className={"gv-ov gv-sfix" + (fix ? " show" : "")}>
        <div className="gv-mono">KI-Builder</div>
        <p>„Ticket anlegen“ ist fehlgeschlagen: Der Zugang zu Zendesk ist abgelaufen. Vorschlag: Zugang erneuern und den Schritt neu starten.</p>
        <span className={"gv-fixbtn" + (fix === 2 ? " done" : "")}>{fix === 2 ? "✓ Repariert" : "Reparatur übernehmen"}</span>
      </div>
      <div className={"gv-ov gv-hist" + (ch === 3 && t > 0.9 ? " show" : "")}>
        <div className="gv-mono">Verlauf</div>
        {runs.map((r, i) => (
          <div key={i} className="row" style={{ opacity: ch === 3 && t > 1.1 + i * 0.35 ? 1 : 0 }}>
            <span>{r[0]}</span>
            <span className="gv-tag ok">✓ erledigt</span>
            <span className="gv-mono">{r[1]}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Story() {
  const reduce = useReducedMotion()
  const wrap = React.useRef(null)
  const pin = React.useRef(null)
  const [ch, setCh] = React.useState(0)
  const [t, setT] = React.useState(0)
  const [inView, setInView] = React.useState(false)
  const [mobile, setMobile] = React.useState(false)

  // Pinnen per transform (funktioniert auch, wenn ein Eltern-Element overflow:hidden hat)
  React.useEffect(() => {
    const el = wrap.current
    if (!el) return
    let raf = 0
    const upd = () => {
      raf = 0
      const vh = window.innerHeight
      const small = window.innerWidth < 900
      setMobile(small)
      const r = el.getBoundingClientRect()
      setInView(r.top < vh && r.bottom > 0)
      if (small) {
        if (pin.current) pin.current.style.transform = "none"
        return
      }
      const travel = el.offsetHeight - vh
      const y = Math.min(Math.max(-r.top, 0), Math.max(travel, 0))
      if (pin.current) pin.current.style.transform = `translate3d(0, ${y}px, 0)`
      const prog = travel > 0 ? y / travel : 0
      setCh(Math.min(3, Math.floor(prog * 4)))
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(upd)
    }
    upd()
    window.addEventListener("scroll", on, { passive: true })
    window.addEventListener("resize", on)
    return () => {
      window.removeEventListener("scroll", on)
      window.removeEventListener("resize", on)
      cancelAnimationFrame(raf)
    }
  }, [])

  // Uhr je Kapitel
  React.useEffect(() => {
    if (reduce) {
      setT(99)
      return
    }
    if (!inView) return
    setT(0)
    const s = performance.now()
    const id = setInterval(() => setT((performance.now() - s) / 1000), 50)
    return () => clearInterval(id)
  }, [ch, inView, reduce])

  // Auf schmalen Bildschirmen wechseln die Kapitel von selbst
  React.useEffect(() => {
    if (!mobile || !inView || reduce) return
    const id = setInterval(() => setCh((c) => (c + 1) % 4), 7000)
    return () => clearInterval(id)
  }, [mobile, inView, reduce])

  return (
    <section className="gv-frame gv-light gv-story" ref={wrap}>
      <div className="gv-ground">
        <i style={{ left: "-10%", top: "-10%", width: "55%", height: "40%", background: "#FFFFFF", opacity: 0.9 }} />
        <i style={{ right: "-15%", top: "30%", width: "50%", height: "40%", background: "#B9C1C8", opacity: 0.45 }} />
      </div>
      <div className="gv-pin" ref={pin}>
        <div className="gv-in gv-story-in">
          <div className="gv-story-l">
            <div className="gv-mono gv-label">Die Arbeitsfläche</div>
            <h2 className="gv-h2 gv-h2s">
              Vom Satz
              <br />
              <span className="g">zum laufenden Workflow.</span>
            </h2>
            <div className="gv-chaps">
              {CHAPTERS.map((c, i) => (
                <button key={i} className={"gv-chap" + (i === ch ? " on" : "")} onClick={() => setCh(i)} type="button">
                  <span className="gv-mono">{c.k}</span>
                  <span className="tt">{c.t}</span>
                  <span className="pp">{c.p}</span>
                </button>
              ))}
            </div>
          </div>
          <Stage ch={ch} t={t} />
        </div>
      </div>
    </section>
  )
}

/* ---------- Stil ---------- */
const CSS = `
.gv{--lime:#A8EB4F;--ink:#080808;background:#0B0D0F;padding:14px;display:flex;flex-direction:column;gap:14px;font-family:Archivo,system-ui,sans-serif;color:rgba(255,255,255,.94);-webkit-font-smoothing:antialiased;width:100%;box-sizing:border-box}
.gv *{box-sizing:border-box}
.gv a{text-decoration:none;color:inherit}
.gv-frame{position:relative;border-radius:36px;overflow:hidden;overflow:clip;isolation:isolate}
.gv-dark{background:#0B0D0F;border:1px solid rgba(255,255,255,.11);box-shadow:inset 0 1px 0 rgba(255,255,255,.10)}
.gv-light{background:#E4E6E8;color:#080808;border:1px solid rgba(255,255,255,.85);box-shadow:inset 0 1px 0 #fff}
.gv-ground{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
.gv-ground i{position:absolute;border-radius:50%;filter:blur(80px)}
.gv-ground .st{border-radius:90px;filter:blur(50px);transform:rotate(18deg)}
.gv-in{position:relative;max-width:1240px;margin:0 auto;padding:0 64px}
.gv-mono{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase}
.gv-nav{position:relative;height:92px;display:flex;align-items:center;justify-content:space-between;padding:0 30px;z-index:5}
.gv-links{display:flex;gap:30px;font-family:'JetBrains Mono',ui-monospace,monospace;text-transform:uppercase;letter-spacing:.07em;font-size:12px;color:rgba(255,255,255,.66)}
.gv-notch{position:absolute;left:50%;top:-1px;transform:translateX(-50%);width:300px;height:92px;background:rgba(255,255,255,.085);border:1px solid rgba(255,255,255,.11);border-top:0;border-radius:0 0 36px 36px;display:grid;place-items:center;box-shadow:inset 0 -1px 0 rgba(255,255,255,.06)}
.gv-btn{height:40px;padding:0 18px;border-radius:999px;border:1px solid rgba(255,255,255,.11);background:rgba(255,255,255,.055);display:inline-flex;align-items:center;font-family:'JetBrains Mono',ui-monospace,monospace;text-transform:uppercase;letter-spacing:.07em;font-size:12px;font-weight:500;color:#fff}
.gv-cta{display:inline-flex;align-items:center;gap:14px;height:52px;padding:0 6px 0 22px;border-radius:999px;background:var(--lime);color:var(--ink)!important;font-family:'JetBrains Mono',ui-monospace,monospace;text-transform:uppercase;letter-spacing:.07em;font-weight:500;font-size:13px;transition:transform .16s cubic-bezier(.2,.7,.2,1)}
.gv-cta:hover{transform:translateY(-1px)}
.gv-cta b{width:40px;height:40px;border-radius:50%;background:var(--ink);display:grid;place-items:center}
.gv-ghost{height:52px;padding:0 22px;border-radius:999px;border:1px solid rgba(255,255,255,.11);background:rgba(255,255,255,.055);color:#fff;font-family:'JetBrains Mono',ui-monospace,monospace;text-transform:uppercase;letter-spacing:.07em;font-weight:500;font-size:13px;display:inline-flex;align-items:center}
.gv-hero{min-height:880px;display:flex;flex-direction:column}
.gv-hero .gv-in{flex:1;display:flex;flex-direction:column;width:100%}
.gv-body{position:relative;flex:1}
.gv-text{position:relative;z-index:2;padding-top:70px;max-width:620px}
.gv-chips{display:flex;gap:8px;flex-wrap:wrap}
.gv-chip{height:28px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.11);background:rgba(255,255,255,.055);display:inline-flex;align-items:center;gap:8px;color:rgba(255,255,255,.62)}
.gv-chip i{width:7px;height:7px;border-radius:2px;background:var(--lime);display:inline-block}
.gv-h1{font-size:72px;line-height:.96;letter-spacing:-.05em;font-weight:500;margin:30px 0 0}
.gv-h1 .g{color:rgba(255,255,255,.48)}
.gv-lead{font-size:17px;line-height:1.55;color:rgba(255,255,255,.64);max-width:470px;margin:26px 0 0}
.gv-acts{display:flex;gap:10px;margin-top:34px;flex-wrap:wrap}
.gv-scene{position:absolute;right:-130px;top:-10px;width:820px;height:640px;z-index:1}
.gv-float{position:absolute;left:58%;top:24%;width:250px;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 30px 60px rgba(0,0,0,.35);backdrop-filter:blur(22px) saturate(150%);-webkit-backdrop-filter:blur(22px) saturate(150%)}
.gv-float p{margin:8px 0 0;font-size:13.5px;line-height:1.4;color:rgba(255,255,255,.9)}
.gv-float .gv-mono{color:rgba(255,255,255,.5)}
.gv-ok{display:inline-flex;align-items:center;gap:6px;margin-top:10px;height:22px;padding:0 9px;border-radius:999px;background:var(--lime);color:var(--ink);font-family:'JetBrains Mono',monospace;font-size:10.5px}
.gv-trust{position:relative;z-index:2;padding:40px 0 46px}
.gv-trust .gv-mono{color:rgba(255,255,255,.4)}
.gv-apps{display:flex;gap:40px;flex-wrap:wrap;margin-top:14px;font-weight:600;font-size:20px;letter-spacing:-.02em;color:rgba(255,255,255,.6)}
.gv-sec{padding:120px 0 72px}
.gv-label{color:#5F5F5F}
.gv-h2{font-size:64px;line-height:.98;letter-spacing:-.048em;font-weight:500;margin:22px 0 0;color:#080808}
.gv-h2 .g{color:#6E747A}
.gv-sub{font-size:17px;line-height:1.55;color:#5F5F5F;max-width:540px;margin:24px 0 0}
.gv-cols{display:grid;grid-template-columns:repeat(4,1fr);margin-top:76px;border-top:1px solid rgba(8,8,8,.08)}
.gv-col{padding:22px 26px 30px;border-left:1px solid rgba(8,8,8,.08)}
.gv-col:first-child{border-left:0;padding-left:0}
.gv-col .gv-mono{color:#8C8C8C}
.gv-col svg{width:100%;height:auto;display:block;margin:14px 0 22px;overflow:visible}
.gv-col h3{font-size:17px;font-weight:600;margin:0 0 8px;letter-spacing:-.01em}
.gv-col p{font-size:14px;line-height:1.55;color:#5F5F5F;margin:0}
.gv-more{display:inline-flex;align-items:center;gap:10px;margin-top:44px;font-family:'JetBrains Mono',ui-monospace,monospace;text-transform:uppercase;letter-spacing:.07em;font-weight:500;font-size:12px;color:#080808}
.gv-board{position:relative;margin-top:70px;height:450px}
.gv-card{position:absolute;border-radius:26px;background:rgba(255,255,255,.5);border:1px solid rgba(255,255,255,.85);box-shadow:inset 0 1px 0 #fff,0 30px 60px rgba(40,50,60,.12);backdrop-filter:blur(22px) saturate(160%);-webkit-backdrop-filter:blur(22px) saturate(160%);padding:20px 22px}
.gv-ca{left:0;top:110px;width:380px}
.gv-cb{left:394px;top:110px;width:400px}
.gv-cc{right:0;top:0;width:330px;background:rgba(255,255,255,.75)}
.gv-ch{display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:600}
.gv-ch span{display:flex;align-items:center;gap:8px}
.gv-ch em{font-style:normal;font-family:'JetBrains Mono',monospace;font-weight:400;font-size:10.5px;color:#8C8C8C;border:1px solid rgba(8,8,8,.1);border-radius:999px;padding:3px 8px}
.gv-stat{display:flex;gap:36px;margin:16px 0 12px}
.gv-stat b{display:block;font-size:28px;font-weight:500;letter-spacing:-.03em;line-height:1.1}
.gv-stat span{font-size:12px;color:#5F5F5F}
.gv-run{padding:14px 0 12px;border-top:1px solid rgba(8,8,8,.07)}
.gv-run:first-of-type{border-top:0}
.gv-run .t{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600}
.gv-run p{margin:6px 0 0;font-size:12.5px;line-height:1.45;color:#5F5F5F}
.gv-tag{height:20px;padding:0 8px;border-radius:999px;display:inline-flex;align-items:center;gap:5px;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:400}
.gv-tag.ok{background:var(--lime);color:var(--ink)}
.gv-tag.err{background:rgba(232,97,60,.12);color:#080808}
.gv-tag.err i{width:6px;height:6px;border-radius:50%;background:#E8613C;display:inline-block}
.gv-fix{display:inline-flex;margin-top:8px;font-size:12.5px;font-weight:500;color:#3B7310}
.gv-note{margin-top:18px;color:#8C8C8C}
.gv-end{padding:76px 0}
.gv-end .gv-in{display:flex;align-items:center;justify-content:space-between;gap:30px;flex-wrap:wrap}
.gv-end h2{font-size:40px;letter-spacing:-.03em;font-weight:500;margin:0;line-height:1.05}
.gv-end p{margin:12px 0 0;color:rgba(255,255,255,.62);font-size:15px}
.gv-foot{display:flex;justify-content:space-between;align-items:center;padding:8px 30px 10px;color:rgba(255,255,255,.4)}
.gv-trust-band{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.gv-tcard{display:flex;align-items:center;gap:14px;padding:22px 24px;border-radius:26px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.11);box-shadow:inset 0 1px 0 rgba(255,255,255,.1)}
.gv-tcard svg{flex:none}
.gv-tcard b{display:block;font-size:17px;font-weight:600;letter-spacing:-.01em}
.gv-tcard span{display:block;margin-top:3px;font-family:'JetBrains Mono',monospace;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:rgba(255,255,255,.5)}
.gv-story{height:340vh;overflow:hidden;overflow:clip}
.gv-pin{position:absolute;left:0;right:0;top:0;height:100vh;display:flex;align-items:center;will-change:transform}
.gv-story-in{display:grid;grid-template-columns:390px 1fr;gap:56px;align-items:center;width:100%}
.gv-h2s{font-size:52px;margin-bottom:34px}
.gv-chaps{display:flex;flex-direction:column;border-top:1px solid rgba(8,8,8,.08)}
.gv-chap{all:unset;cursor:pointer;display:grid;grid-template-columns:34px 1fr;padding:16px 0;border-bottom:1px solid rgba(8,8,8,.08);color:#080808}
.gv-chap .gv-mono{color:#8C8C8C;padding-top:4px}
.gv-chap .tt{font-size:19px;font-weight:600;letter-spacing:-.015em;opacity:.38;transition:opacity .24s}
.gv-chap .pp{grid-column:2;font-size:14px;line-height:1.55;color:#5F5F5F;max-height:0;opacity:0;overflow:hidden;transition:max-height .4s cubic-bezier(.2,.7,.2,1),opacity .24s,margin .4s}
.gv-chap.on .tt{opacity:1}
.gv-chap.on .pp{max-height:120px;opacity:1;margin-top:8px}
.gv-stage{position:relative;aspect-ratio:640/470;border-radius:26px;background:#0E1114;background-image:radial-gradient(rgba(255,255,255,.09) 1px,transparent 1.2px);background-size:18px 18px;border:1px solid rgba(255,255,255,.1);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 40px 80px rgba(20,26,32,.28);overflow:hidden;color:#fff}
.gv-stage-top{position:absolute;left:18px;right:18px;top:16px;display:flex;justify-content:space-between;align-items:center;color:rgba(255,255,255,.6)}
.gv-toggle{display:inline-flex;align-items:center;gap:8px}
.gv-toggle i{width:30px;height:17px;border-radius:999px;background:rgba(255,255,255,.14);position:relative;transition:background .24s}
.gv-toggle i:after{content:"";position:absolute;left:2px;top:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:transform .24s cubic-bezier(.2,.7,.2,1)}
.gv-toggle.on i{background:var(--lime)}
.gv-toggle.on i:after{transform:translateX(13px);background:var(--ink)}
.gv-prompt{position:absolute;left:50%;top:52px;transform:translate(-50%,-6px);width:min(82%,520px);display:flex;gap:10px;align-items:flex-start;padding:12px 16px;border-radius:18px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);font-size:13.5px;line-height:1.45;color:rgba(255,255,255,.92);opacity:0;transition:opacity .4s,transform .4s cubic-bezier(.2,.7,.2,1)}
.gv-prompt.show{opacity:1;transform:translate(-50%,0)}
.gv-prompt .sp{color:var(--lime)}
.gv-caret{display:inline-block;width:1.5px;height:1em;background:#fff;margin-left:2px;vertical-align:-2px;animation:gvblink 1s steps(1) infinite}
@keyframes gvblink{50%{opacity:0}}
.gv-stage-svg{position:absolute;left:0;top:50px;width:100%;height:calc(100% - 50px)}
.gv-ov{position:absolute;padding:14px 16px;border-radius:18px;background:rgba(21,26,30,.92);border:1px solid rgba(255,255,255,.12);box-shadow:0 24px 48px rgba(0,0,0,.4);opacity:0;transform:translateY(10px);transition:opacity .4s,transform .4s cubic-bezier(.2,.7,.2,1);pointer-events:none}
.gv-ov.show{opacity:1;transform:none}
.gv-ov .gv-mono{color:rgba(255,255,255,.5)}
.gv-insp{left:18px;bottom:18px;width:230px}
.gv-insp pre{margin:8px 0 0;font-family:'JetBrains Mono',monospace;font-size:11.5px;line-height:1.6;color:rgba(255,255,255,.88)}
.gv-sfix{left:18px;bottom:18px;width:300px}
.gv-sfix p{margin:8px 0 12px;font-size:13px;line-height:1.5;color:rgba(255,255,255,.9)}
.gv-fixbtn{display:inline-flex;height:30px;align-items:center;padding:0 14px;border-radius:999px;background:var(--lime);color:var(--ink);font-family:'JetBrains Mono',monospace;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
.gv-fixbtn.done{background:transparent;color:var(--lime);border:1px solid var(--lime)}
.gv-hist{left:18px;bottom:18px;width:310px}
.gv-hist .row{display:grid;grid-template-columns:1fr auto 60px;gap:12px;align-items:center;padding:8px 0;border-top:1px solid rgba(255,255,255,.08);font-size:13px;transition:opacity .3s}
.gv-hist .row:first-of-type{border-top:0}
.gv-hist .row .gv-mono{text-align:right}
.gv-model-hero{position:absolute!important;inset:-4% -6% 0 -10%}
.gv-model-sm{width:100%;height:210px;margin:14px 0 22px}
.gv-drop{animation:gvflow 1.6s linear infinite}
@keyframes gvflow{to{stroke-dashoffset:-16}}
@media (prefers-reduced-motion:reduce){.gv-drop{animation:none}}
@media (max-width:1180px){
.gv-scene{position:relative;right:auto;top:auto;width:100%;height:auto;aspect-ratio:820/640;margin-top:30px}
.gv-text{max-width:none}
.gv-cols{grid-template-columns:1fr 1fr}
.gv-col:nth-child(3){border-left:0;padding-left:0}
.gv-board{height:auto;display:grid;gap:14px}
.gv-trust-band{grid-template-columns:1fr 1fr}
.gv-story{height:auto}
.gv-pin{position:relative;height:auto;padding:90px 0}
.gv-story-in{grid-template-columns:1fr;gap:34px}
.gv-card{position:relative;left:auto;right:auto;top:auto;width:auto}
}
@media (max-width:720px){
.gv-in{padding:0 22px}
.gv-h1,.gv-h2{font-size:42px}
.gv-links,.gv-float{display:none}
.gv-notch{width:180px}
.gv-cols{grid-template-columns:1fr}
.gv-col{border-left:0;padding-left:0}
.gv-sec{padding:80px 0 50px}
}
`

/* ---------- Seite ---------- */
export default function GenesisVision(props) {
  const [r2, on2] = useOn(0.25)
  const [r3, on3] = useOn(0.3)
  const [r2h, on2h] = useOn(0.6)
  const [r3h, on3h] = useOn(0.6)
  const cols = [
    { n: "Schritt 01", t: "In eigenen Worten", p: "Sie beschreiben die Aufgabe als Satz. Der KI-Builder setzt daraus die Schritte auf die Arbeitsfläche.", I: Ill1, m: props.describeModel },
    { n: "Schritt 02", t: "Jeden Schritt prüfen", p: "Ein Testlauf mit Beispieldaten zeigt bei jedem Schritt, was hereinkam und was weiterging.", I: Ill2, m: props.checkModel },
    { n: "Schritt 03", t: "Viele Einträge, ein Ablauf", p: "Ob zehn oder zehntausend Einträge: Der Workflow arbeitet jeden gleich ab, bei seinem Auslöser.", I: Ill3, m: props.manyModel },
    { n: "Schritt 04", t: "Jeder Lauf bleibt sichtbar", p: "Im Verlauf steht jeder Lauf mit seinen Daten. Hängt ein Schritt, schlägt die KI die Reparatur vor.", I: Ill4, m: props.historyModel },
  ]
  return (
    <div className="gv" style={props.style}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" />
      <style>{CSS}</style>

      {/* HERO – Dunkelglas */}
      <section className="gv-frame gv-dark gv-hero">
        <div className="gv-ground">
          <i style={{ right: "-12%", top: "-25%", width: "62%", height: "85%", background: "#3A4650", opacity: 0.5 }} />
          <i style={{ left: "-18%", bottom: "-35%", width: "58%", height: "75%", background: "#262C31", opacity: 0.9 }} />
          <i style={{ right: "6%", bottom: "-30%", width: "55%", height: "62%", background: "#5B6670", opacity: 0.42 }} />
          <i className="st" style={{ right: "34%", top: "-15%", width: "13%", height: "130%", background: "rgba(201,210,216,.13)" }} />
        </div>
        <nav className="gv-nav">
          <div className="gv-links">
            <a href="#">Produkt</a>
            <a href="#">Preise</a>
            <a href="#">Doku</a>
          </div>
          <div className="gv-notch">
            <Mark size={40} />
          </div>
          <a className="gv-btn" href="#">Anmelden</a>
        </nav>
        <div className="gv-in">
          <div className="gv-body">
            <div className="gv-text">
              <Up on d={0.05}>
                <div className="gv-chips">
                  <span className="gv-chip gv-mono">Gehostet in der EU · AV-Vertrag</span>
                  <span className="gv-chip gv-mono">
                    Status <i /> bereit
                  </span>
                </div>
              </Up>
              <h1 className="gv-h1">
                <Reveal className="g" text="Ein Satz rein." delay={0.15} />
                <br />
                <Reveal text="Ein Workflow raus." delay={0.55} />
              </h1>
              <Up on d={1.0}>
                <p className="gv-lead">Beschreiben Sie eine Aufgabe in eigenen Worten. Der KI-Builder setzt sie als Schritte auf die Arbeitsfläche. Sie prüfen jeden Schritt und schalten ein.</p>
              </Up>
              <Up on d={1.15}>
                <div className="gv-acts">
                  <a className="gv-cta" href="#">
                    Kostenlos starten
                    <b>
                      <Arrow c={LIME} />
                    </b>
                  </a>
                  <a className="gv-ghost" href="#">So funktioniert’s</a>
                </div>
              </Up>
            </div>
            <div className="gv-scene">
              {props.heroModel ? <ModelView src={props.heroModel} dark className="gv-model-hero" yaw={props.heroYaw} elevation={props.heroElevation} zoom={props.heroZoom} /> : <HeroScene />}
              <Up on d={2.4} className="gv-float">
                <div className="gv-mono">Testlauf · Anfragen verteilen</div>
                <p>Die Anfrage ging an den Vertrieb. Fünf Schritte, jeder erfolgreich.</p>
                <span className="gv-ok">✓ erledigt</span>
              </Up>
            </div>
          </div>
          <Up on d={1.4} className="gv-trust">
            <div className="gv-mono">Verbunden mit 2.600+ Apps</div>
            <div className="gv-apps">
              <span>Gmail</span>
              <span>Slack</span>
              <span>DATEV</span>
              <span>sevDesk</span>
              <span>HubSpot</span>
              <span>Shopify</span>
            </div>
          </Up>
        </div>
      </section>

      {/* VERTRAUEN */}
      <Trust />

      {/* ARBEITSFLÄCHE – Scroll-Kapitel */}
      <Story />

      {/* SO ARBEITET GENESIS – Milchglas */}
      <section className="gv-frame gv-light gv-sec">
        <div className="gv-ground">
          <i style={{ left: "-10%", top: "-30%", width: "60%", height: "70%", background: "#FFFFFF", opacity: 0.9 }} />
          <i style={{ right: "-15%", top: "10%", width: "50%", height: "70%", background: "#B9C1C8", opacity: 0.45 }} />
          <i className="st" style={{ left: "40%", top: "-20%", width: "12%", height: "120%", background: "rgba(255,255,255,.8)" }} />
        </div>
        <div className="gv-in">
          <div ref={r2h}>
            <div className="gv-mono gv-label">So arbeitet Genesis</div>
            <h2 className="gv-h2">
              <Reveal text="Gebaut für die Arbeit," on={on2h} />
              <br />
              <Reveal className="g" text="die sonst liegen bleibt." on={on2h} delay={0.35} />
            </h2>
            <Up on={on2h} d={0.7}>
              <p className="gv-sub">Genesis übernimmt die Klickarbeit zwischen Ihren Apps. Die Entscheidung bleibt bei jedem Schritt bei Ihnen.</p>
            </Up>
          </div>
          <div className="gv-cols" ref={r2}>
            {cols.map((c, i) => (
              <Up key={i} on={on2} d={i * 0.12} className="gv-col">
                <div className="gv-mono">{c.n}</div>
                {c.m ? <ModelView src={c.m} className="gv-model-sm" yaw={props.smallYaw} elevation={32} zoom={1.05} sway={0.2} /> : <c.I on={on2} />}
                <h3>{c.t}</h3>
                <p>{c.p}</p>
              </Up>
            ))}
          </div>
          <a className="gv-more" href="#">
            So arbeitet der KI-Builder <Arrow />
          </a>
        </div>
      </section>

      {/* VERLAUF – Milchglas */}
      <section className="gv-frame gv-light gv-sec">
        <div className="gv-ground">
          <i style={{ right: "-10%", top: "-20%", width: "55%", height: "70%", background: "#FFFFFF", opacity: 0.95 }} />
          <i style={{ left: "-10%", bottom: "-30%", width: "55%", height: "70%", background: "#C7CCD1", opacity: 0.6 }} />
        </div>
        <div className="gv-in">
          <div ref={r3h}>
            <div className="gv-mono gv-label">Verlauf</div>
            <h2 className="gv-h2">
              <Reveal text="Sie sehen jeden Lauf," on={on3h} />
              <br />
              <Reveal className="g" text="bevor jemand fragt." on={on3h} delay={0.35} />
            </h2>
            <Up on={on3h} d={0.7}>
              <p className="gv-sub">Läufe, Einträge und Fehler an einem Ort. Hängt ein Schritt, schlägt der KI-Builder die Reparatur vor, und Sie entscheiden.</p>
            </Up>
          </div>
          <div className="gv-board" ref={r3}>
            <Up on={on3} d={0} className="gv-card gv-ca">
              <div className="gv-ch">
                <span>Läufe nach Tag</span>
                <em>2026</em>
              </div>
              <div className="gv-stat">
                <div>
                  <b>12.480</b>
                  <span>Läufe diesen Monat</span>
                </div>
                <div>
                  <b>3.912</b>
                  <span>ganz ohne Handarbeit</span>
                </div>
              </div>
              <Heat on={on3} />
            </Up>
            <Up on={on3} d={0.12} className="gv-card gv-cb">
              <div className="gv-ch">
                <span>Was noch Handarbeit braucht</span>
              </div>
              <div className="gv-stat">
                <div>
                  <b>996</b>
                  <span>automatisch erledigt</span>
                </div>
                <div>
                  <b>4</b>
                  <span>für Menschen</span>
                </div>
              </div>
              <Stream on={on3} />
            </Up>
            <Up on={on3} d={0.3} className="gv-card gv-cc">
              <div className="gv-ch">
                <span>Verlauf · heute</span>
                <em>30.11.</em>
              </div>
              <div style={{ marginTop: 10 }}>
                <div className="gv-run">
                  <div className="t">
                    Anfragen verteilen <span className="gv-tag ok">✓ erledigt</span>
                  </div>
                  <p>12 Einträge · 5 Schritte · 1,4 s</p>
                </div>
                <div className="gv-run">
                  <div className="t">
                    Rechnungen in die Buchhaltung{" "}
                    <span className="gv-tag err">
                      <i />
                      Fehler
                    </span>
                  </div>
                  <p>Schritt 4 · Zugang zu sevDesk abgelaufen</p>
                  <span className="gv-fix">KI-Builder schlägt eine Reparatur vor</span>
                </div>
                <div className="gv-run">
                  <div className="t">
                    Support-Anfragen sortieren <span className="gv-tag ok">✓ erledigt</span>
                  </div>
                  <p>38 Einträge · 4 Schritte · 2,1 s</p>
                </div>
              </div>
            </Up>
          </div>
          <div className="gv-mono gv-note">Beispieldaten</div>
        </div>
      </section>

      {/* ABSCHLUSS – Dunkelglas */}
      <section className="gv-frame gv-dark gv-end">
        <div className="gv-ground">
          <i style={{ right: "-10%", top: "-60%", width: "50%", height: "180%", background: "#3A4650", opacity: 0.45 }} />
        </div>
        <div className="gv-in">
          <div>
            <h2>Starten Sie mit dem Free-Plan.</h2>
            <p>Keine Karte nötig. Upgraden Sie, wenn Ihre Workflows mehr brauchen.</p>
          </div>
          <a className="gv-cta" href="#">
            Kostenlos starten
            <b>
              <Arrow c={LIME} />
            </b>
          </a>
        </div>
      </section>
      <div className="gv-foot gv-mono">
        <span>© 2026 nexonline · Genesis</span>
        <span>Vision · Entwurf</span>
      </div>
    </div>
  )
}

const CDN = "https://cdn.jsdelivr.net/gh/jahnjoshuacremer-ops/genesis-vision-3d@v1/"
GenesisVision.defaultProps = {
  heroModel: CDN + "01-hero-plattform.glb",
  describeModel: CDN + "02-beschreiben.glb",
  checkModel: CDN + "03-pruefen.glb",
  manyModel: CDN + "04-viele-eintraege.glb",
  historyModel: CDN + "05-verlauf.glb",
  heroYaw: 0,
  heroElevation: 30,
  heroZoom: 0.88,
  smallYaw: 0,
}

/* Eigenschaften im Framer-Panel: hier die GLB-Dateien aus Tripo hineinziehen */
addPropertyControls(GenesisVision, {
  heroModel: { type: ControlType.File, title: "3D Hero", allowedFileTypes: ["glb", "gltf"] },
  heroYaw: { type: ControlType.Number, title: "Hero Drehung", min: -180, max: 180, step: 1, unit: "°" },
  heroElevation: { type: ControlType.Number, title: "Hero Blickhöhe", min: 5, max: 80, step: 1, unit: "°" },
  heroZoom: { type: ControlType.Number, title: "Hero Zoom", min: 0.5, max: 2, step: 0.05 },
  describeModel: { type: ControlType.File, title: "3D Schritt 01", allowedFileTypes: ["glb", "gltf"] },
  checkModel: { type: ControlType.File, title: "3D Schritt 02", allowedFileTypes: ["glb", "gltf"] },
  manyModel: { type: ControlType.File, title: "3D Schritt 03", allowedFileTypes: ["glb", "gltf"] },
  historyModel: { type: ControlType.File, title: "3D Schritt 04", allowedFileTypes: ["glb", "gltf"] },
  smallYaw: { type: ControlType.Number, title: "Schritte Drehung", min: -180, max: 180, step: 1, unit: "°" },
})
