import { t } from './language'
import { useEffect, useRef, useState } from 'react'
import { ScanLine } from 'lucide-react'
import { barcodeKey } from './inventory'
type NativeDetector = new (options: { formats: string[] }) => {
  detect: (video: HTMLVideoElement) => Promise<{ rawValue: string }[]>
}

export function Scanner({ onRead }: { onRead: (code: string) => void }) {
  const [active, setActive] = useState(false)
  const [message, setMessage] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const result = useRef(onRead)
  result.current = onRead
  const Detector = (window as Window & { BarcodeDetector?: NativeDetector })
    .BarcodeDetector
  useEffect(() => {
    if (!active || !Detector) return
    let stopped = false,
      stream: MediaStream | undefined,
      timer: number
    const finish = (message: string) => {
      if (stopped) return
      setMessage(message)
      setActive(false)
      cleanup()
    }
    const hide = () => finish('Scan paused. Tap Scan to try again.')
    function cleanup() {
      stopped = true
      clearTimeout(timer)
      clearTimeout(limit)
      stream?.getTracks().forEach((track) => track.stop())
      stream = undefined
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', hide)
    }
    const limit = window.setTimeout(
      () => finish('Scan timed out. Type the digits or try again.'),
      30000,
    )
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', hide)
    async function run(Detector: NativeDetector) {
      const detector = new Detector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'itf'],
      })
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      })
      if (stopped || !video.current) {
        cleanup()
        return
      }
      const preview = video.current
      preview.srcObject = stream
      await preview.play()
      async function read() {
        if (stopped) return
        try {
          const codes = await detector.detect(preview)
          if (stopped) return
          if (codes.length === 1) {
            const code = codes[0].rawValue
            try {
              barcodeKey(code)
              finish('Barcode read. Check the product.')
              result.current(code)
              return
            } catch {
              setMessage('Check the barcode or type the digits.')
            }
          } else if (codes.length > 1) setMessage('Show just one barcode.')
          timer = window.setTimeout(read, 250)
        } catch {
          finish('Cannot read barcodes here. Type the digits.')
        }
      }
      await read()
    }
    run(Detector).catch(() =>
      finish('Camera unavailable. You can type the digits instead.'),
    )
    return cleanup
  }, [active, Detector])
  if (!Detector || !navigator.mediaDevices?.getUserMedia)
    return (
      <small>
        {t('Camera scanning unavailable here. Type the barcode instead.')}
      </small>
    )
  return (
    <div className="reader">
      {active && (
        <video
          aria-label={t('Barcode preview')}
          ref={video}
          muted
          playsInline
        />
      )}
      <button
        type="button"
        className="outline"
        onClick={() => {
          setMessage('')
          setActive(!active)
        }}
      >
        <ScanLine />
        {t(active ? 'Stop scan' : 'Scan')}
      </button>
      <small role="status">
        {t(
          message ||
            (active
              ? 'Point the camera at one barcode.'
              : 'Camera only while scanning. No photos saved.'),
        )}
      </small>
    </div>
  )
}
