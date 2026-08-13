
import { useEffect, useRef, useState } from 'react'
import './App.css'

const DEFAULT_PARTICIPANTS = [
    'Dulce Celeste',
    'Dayana Abihail',
    'Adriana Miley',
    'Juliceth Carely',
    'Diana',
    'Cristhel Brigith',
    'Grace Lady',
    'Daleska Dakeishy',
    'Hilary Minerva',
    'Grecia Chantal',
    'Maria Luisa',
    'Luisa Elena',
    'Fiori',
    'Kiara Maythe',
    'Dexy Ibeth',
    'Denice Maria',
    'Angela Maria',
    'Tirzah Abigail',
    'Steisi Kristel',
    'Yadira Helen',
    'Rommy Sayuri',
    'Brithany Hade',
    'Mary',
    'Greicy Sthefany',
    'Carlene Alexandra',
    'Patricia Geraldine',
    'Lucia Fernanda',
    'Xiomara Maialen',
    'Darlly Danila',
    'Vania Nicole',
]

const MAX_STUDENTS = 35
const STORAGE_KEY = 'bomba-game-state'

type StoredState = {
    participants: string[]
    winners: string[]
}

function loadStoredState(): StoredState {
    if (typeof window === 'undefined') {
        return {
            participants: DEFAULT_PARTICIPANTS,
            winners: [],
        }
    }

    const rawState = window.localStorage.getItem(STORAGE_KEY)

    if (!rawState) {
        return {
            participants: DEFAULT_PARTICIPANTS,
            winners: [],
        }
    }

    try {
        const parsedState = JSON.parse(rawState) as Partial<StoredState>

        return {
            participants: Array.isArray(parsedState.participants)
                ? parsedState.participants.filter(
                    (item): item is string => typeof item === 'string',
                )
                : DEFAULT_PARTICIPANTS,
            winners: Array.isArray(parsedState.winners)
                ? parsedState.winners.filter(
                    (item): item is string => typeof item === 'string',
                )
                : [],
        }
    } catch {
        return {
            participants: DEFAULT_PARTICIPANTS,
            winners: [],
        }
    }
}

/* =========================================================
   AUDIO
   ========================================================= */

function createAudioContext() {
    const AudioContextClass =
        window.AudioContext ||
        (window as typeof window & {
            webkitAudioContext?: typeof AudioContext
        }).webkitAudioContext

    if (!AudioContextClass) {
        return null
    }

    return new AudioContextClass()
}

function playTick(audioContext: AudioContext, intensity = 1) {
    const now = audioContext.currentTime

    const oscillator = audioContext.createOscillator()
    const gain = audioContext.createGain()

    oscillator.type = 'square'

    // Sonido metálico corto
    oscillator.frequency.setValueAtTime(850 + intensity * 120, now)
    oscillator.frequency.exponentialRampToValueAtTime(420, now + 0.045)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(
        0.12 + intensity * 0.04,
        now + 0.005,
    )
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)

    oscillator.connect(gain)
    gain.connect(audioContext.destination)

    oscillator.start(now)
    oscillator.stop(now + 0.06)
}

function playBoom(audioContext: AudioContext) {
    const now = audioContext.currentTime

    /* -------- BOOM GRAVE -------- */

    const oscillator = audioContext.createOscillator()
    const gain = audioContext.createGain()

    oscillator.type = 'sine'

    oscillator.frequency.setValueAtTime(130, now)
    oscillator.frequency.exponentialRampToValueAtTime(35, now + 0.7)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.8, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9)

    oscillator.connect(gain)
    gain.connect(audioContext.destination)

    oscillator.start(now)
    oscillator.stop(now + 0.95)

    /* -------- CHISPA / EXPLOSIÓN -------- */

    const noiseBuffer = audioContext.createBuffer(
        1,
        audioContext.sampleRate * 0.5,
        audioContext.sampleRate,
    )

    const data = noiseBuffer.getChannelData(0)

    for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1
    }

    const noise = audioContext.createBufferSource()
    const noiseGain = audioContext.createGain()
    const filter = audioContext.createBiquadFilter()

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1500, now)
    filter.frequency.exponentialRampToValueAtTime(250, now + 0.5)

    noiseGain.gain.setValueAtTime(0.0001, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.45, now + 0.01)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)

    noise.connect(filter)
    filter.connect(noiseGain)
    noiseGain.connect(audioContext.destination)

    noise.start(now)
    noise.stop(now + 0.5)

    /* -------- GOLPE SECUNDARIO -------- */

    const hit = audioContext.createOscillator()
    const hitGain = audioContext.createGain()

    hit.type = 'triangle'

    hit.frequency.setValueAtTime(260, now)
    hit.frequency.exponentialRampToValueAtTime(60, now + 0.35)

    hitGain.gain.setValueAtTime(0.0001, now)
    hitGain.gain.exponentialRampToValueAtTime(0.3, now + 0.01)
    hitGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4)

    hit.connect(hitGain)
    hitGain.connect(audioContext.destination)

    hit.start(now)
    hit.stop(now + 0.45)
}

/* =========================================================
   APP
   ========================================================= */

function App() {
    const initialState = loadStoredState()

    const [participants, setParticipants] = useState(
        initialState.participants,
    )
    const [winners, setWinners] = useState(initialState.winners)
    const [newParticipant, setNewParticipant] = useState('')
    const [currentBombIndex, setCurrentBombIndex] = useState(0)
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
    const [explosionIndex, setExplosionIndex] = useState<number | null>(null)
    const [winnerName, setWinnerName] = useState('')
    const [isWinnerModalOpen, setIsWinnerModalOpen] = useState(false)
    const [isRunning, setIsRunning] = useState(false)
    const [statusMessage, setStatusMessage] = useState('Lista lista.')

    const intervalRef = useRef<number | null>(null)
    const explosionTimeoutRef = useRef<number | null>(null)
    const modalTimeoutRef = useRef<number | null>(null)

    /* AudioContext */
    const audioContextRef = useRef<AudioContext | null>(null)

    useEffect(() => {
        window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                participants,
                winners,
            }),
        )
    }, [participants, winners])

    useEffect(() => {
        if (participants.length === 0) {
            setSelectedIndex(null)
            setExplosionIndex(null)
            setCurrentBombIndex(0)

            setStatusMessage(
                winners.length > 0
                    ? 'Todas ya respondieron.'
                    : 'Agrega personas para comenzar.',
            )

            return
        }

        if (currentBombIndex >= participants.length) {
            setCurrentBombIndex(0)
        }

        if (
            selectedIndex !== null &&
            selectedIndex >= participants.length
        ) {
            setSelectedIndex(null)
        }
    }, [
        participants,
        winners.length,
        currentBombIndex,
        selectedIndex,
    ])

    /* Limpiar timers */
    useEffect(() => {
        return () => {
            if (intervalRef.current !== null) {
                window.clearInterval(intervalRef.current)
            }

            if (explosionTimeoutRef.current !== null) {
                window.clearTimeout(explosionTimeoutRef.current)
            }

            if (modalTimeoutRef.current !== null) {
                window.clearTimeout(modalTimeoutRef.current)
            }

            if (audioContextRef.current) {
                audioContextRef.current.close()
            }
        }
    }, [])

    /* =========================================================
       AUDIO
       ========================================================= */

    const initializeAudio = async () => {
        if (!audioContextRef.current) {
            audioContextRef.current = createAudioContext()
        }

        if (
            audioContextRef.current &&
            audioContextRef.current.state === 'suspended'
        ) {
            await audioContextRef.current.resume()
        }

        return audioContextRef.current
    }

    /* =========================================================
       PARTICIPANTES
       ========================================================= */

    const addParticipant = () => {
        const trimmedName = newParticipant.trim()

        if (
            !trimmedName ||
            participants.length >= MAX_STUDENTS ||
            isRunning
        ) {
            return
        }

        setParticipants((current) =>
            [...current, trimmedName].slice(0, MAX_STUDENTS),
        )

        setNewParticipant('')
        setStatusMessage(`${trimmedName} agregada.`)
    }

    const removeParticipant = (indexToRemove: number) => {
        if (isRunning) {
            return
        }

        setParticipants((current) =>
            current.filter((_, index) => index !== indexToRemove),
        )

        setStatusMessage('Persona eliminada.')
    }

    /* =========================================================
       RESET
       ========================================================= */

    const handleReset = () => {
        if (intervalRef.current !== null) {
            window.clearInterval(intervalRef.current)
            intervalRef.current = null
        }

        if (explosionTimeoutRef.current !== null) {
            window.clearTimeout(explosionTimeoutRef.current)
            explosionTimeoutRef.current = null
        }

        if (modalTimeoutRef.current !== null) {
            window.clearTimeout(modalTimeoutRef.current)
            modalTimeoutRef.current = null
        }

        window.localStorage.removeItem(STORAGE_KEY)

        setParticipants(DEFAULT_PARTICIPANTS)
        setWinners([])
        setNewParticipant('')
        setCurrentBombIndex(0)
        setSelectedIndex(null)
        setExplosionIndex(null)
        setWinnerName('')
        setIsWinnerModalOpen(false)
        setIsRunning(false)
        setStatusMessage('Juego reiniciado.')
    }

    /* =========================================================
       INICIAR JUEGO
       ========================================================= */

    const handleStart = async () => {
        if (participants.length === 0 || isRunning) {
            return
        }

        /* Activar audio desde el click del usuario */
        const audio = await initializeAudio()

        if (intervalRef.current !== null) {
            window.clearInterval(intervalRef.current)
        }

        const startIndex =
            currentBombIndex % participants.length

        const finalIndex =
            Math.floor(Math.random() * participants.length)

        const extraRounds =
            2 + Math.floor(Math.random() * 4)

        const totalSteps =
            extraRounds * participants.length +
            ((finalIndex - startIndex + participants.length) %
                participants.length)

        let step = 0

        setIsRunning(true)
        setSelectedIndex(null)
        setExplosionIndex(null)
        setWinnerName('')
        setIsWinnerModalOpen(false)
        setStatusMessage('Girando...')

        /*
          Al principio va rápido.
          Después se va frenando.
        */
        const getIntervalSpeed = () => {
            const progress = step / totalSteps

            if (progress < 0.55) {
                return 75
            }

            if (progress < 0.7) {
                return 95
            }

            if (progress < 0.82) {
                return 120
            }

            if (progress < 0.91) {
                return 160
            }

            if (progress < 0.96) {
                return 220
            }

            return 300
        }

        const runStep = () => {
            step += 1

            const nextIndex =
                (startIndex + step) % participants.length

            setCurrentBombIndex(nextIndex)

            /*
              TAC TAC TAC
      
              El sonido cambia ligeramente según
              la intensidad del giro.
            */
            if (audio) {
                const progress = step / totalSteps

                const intensity =
                    progress < 0.55
                        ? 1
                        : progress < 0.8
                            ? 0.8
                            : 0.6

                playTick(audio, intensity)
            }

            /* Llegamos al ganador */
            if (step >= totalSteps) {
                if (intervalRef.current !== null) {
                    window.clearTimeout(intervalRef.current)
                }

                intervalRef.current = null

                setIsRunning(false)
                setSelectedIndex(finalIndex)
                setCurrentBombIndex(finalIndex)
                setExplosionIndex(finalIndex)
                setWinnerName(participants[finalIndex])
                setStatusMessage(
                    `Turno: ${participants[finalIndex]}`,
                )

                /*
                  💥 BOOM
                */
                if (audio) {
                    playBoom(audio)
                }

                if (explosionTimeoutRef.current !== null) {
                    window.clearTimeout(
                        explosionTimeoutRef.current,
                    )
                }

                if (modalTimeoutRef.current !== null) {
                    window.clearTimeout(modalTimeoutRef.current)
                }

                explosionTimeoutRef.current =
                    window.setTimeout(() => {
                        setExplosionIndex(null)
                    }, 900)

                modalTimeoutRef.current =
                    window.setTimeout(() => {
                        setParticipants((current) =>
                            current.filter(
                                (_, index) => index !== finalIndex,
                            ),
                        )

                        setWinners((current) => [
                            ...current,
                            participants[finalIndex],
                        ])

                        setCurrentBombIndex(0)
                        setIsWinnerModalOpen(true)
                    }, 920)

                return
            }

            /*
              Programar siguiente movimiento.
              Esto permite que la bomba vaya frenando.
            */
            intervalRef.current = window.setTimeout(
                runStep,
                getIntervalSpeed(),
            )
        }

        /* Primer movimiento */
        intervalRef.current = window.setTimeout(
            runStep,
            100,
        )
    }

    /* =========================================================
       RENDER
       ========================================================= */

    return (
        <main className="game-shell">
            <section className="game-header">
                <h1>Bomba en mesa redonda</h1>

                <div className="status-card">
                    <span
                        className={`status-dot ${isRunning ? 'running' : 'idle'
                            }`}
                    />

                    <p>{statusMessage}</p>
                </div>
            </section>

            <section className="game-layout">
                <aside className="control-panel">
                    <div className="panel-top">
                        <strong>En juego</strong>

                        <span>
                            {participants.length}/{MAX_STUDENTS}
                        </span>
                    </div>

                    <div className="add-row">
                        <input
                            type="text"
                            value={newParticipant}
                            onChange={(event) =>
                                setNewParticipant(event.target.value)
                            }
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault()
                                    addParticipant()
                                }
                            }}
                            placeholder="Agregar nombre"
                            disabled={
                                isRunning ||
                                participants.length >= MAX_STUDENTS
                            }
                        />

                        <button
                            type="button"
                            className="secondary-button"
                            onClick={addParticipant}
                            disabled={
                                isRunning ||
                                participants.length >= MAX_STUDENTS ||
                                newParticipant.trim() === ''
                            }
                        >
                            Agregar
                        </button>
                    </div>

                    <ul className="participant-list">
                        {participants.map((name, index) => (
                            <li
                                key={`${name}-${index}`}
                                className={
                                    selectedIndex === index
                                        ? 'active'
                                        : ''
                                }
                            >
                                <span>{name}</span>

                                <button
                                    type="button"
                                    className="remove-button"
                                    onClick={() =>
                                        removeParticipant(index)
                                    }
                                    disabled={isRunning}
                                    aria-label={`Eliminar a ${name}`}
                                >
                                    x
                                </button>
                            </li>
                        ))}
                    </ul>

                    <div className="panel-top winners-top">
                        <strong>Ganadoras</strong>

                        <span>{winners.length}</span>
                    </div>

                    <ul className="winner-list">
                        {winners.length === 0 && (
                            <li className="empty-row">
                                Aun no hay ganadoras.
                            </li>
                        )}

                        {winners.map((name, index) => (
                            <li key={`${name}-winner-${index}`}>
                                <span>{name}</span>

                                <span className="winner-badge">
                                    🏆
                                </span>
                            </li>
                        ))}
                    </ul>

                    <button
                        type="button"
                        className="reset-button"
                        onClick={handleReset}
                    >
                        RESET
                    </button>
                </aside>

                <section className="round-table-card">
                    <div className="round-table">
                        <div className="table-shadow"></div>

                        {participants.map((name, index) => {
                            const angle =
                                (360 / participants.length) * index

                            const isActiveBomb =
                                participants.length > 0 &&
                                currentBombIndex === index

                            const isSelected =
                                selectedIndex === index

                            return (
                                <div
                                    key={`${name}-${index}`}
                                    className={`student-seat ${isSelected ? 'selected' : ''
                                        } ${isActiveBomb
                                            ? 'bomb-nearby'
                                            : ''
                                        }`}
                                    style={{
                                        transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(calc(-1 * var(--seat-radius))) rotate(${-angle}deg)`,
                                    }}
                                >
                                    <div className="name-tag">
                                        {name}
                                    </div>

                                    <div
                                        className="student-avatar"
                                        aria-hidden="true"
                                    >
                                        <span className="head"></span>
                                        <span className="body"></span>
                                    </div>
                                </div>
                            )
                        })}

                        {participants.length > 0 && (
                            <div
                                className={`bomb ${isRunning ? 'moving' : ''
                                    }`}
                                style={{
                                    transform: `translate(-50%, -50%) rotate(${(360 / participants.length) * currentBombIndex}deg) translateY(calc(-1 * var(--bomb-radius)))`,
                                }}
                                aria-hidden="true"
                            >
                                <span className="bomb-core"></span>
                                <span className="bomb-fuse"></span>
                            </div>
                        )}

                        {participants.length > 0 &&
                            explosionIndex !== null && (
                                <div
                                    className="explosion"
                                    style={{
                                        transform: `translate(-50%, -50%) rotate(${(360 / participants.length) * explosionIndex}deg) translateY(calc(-1 * var(--bomb-radius)))`,
                                    }}
                                    aria-hidden="true"
                                >
                                    <span></span>
                                </div>
                            )}

                        <button
                            type="button"
                            className="start-button"
                            onClick={handleStart}
                            disabled={
                                participants.length === 0 ||
                                isRunning
                            }
                        >
                            {isRunning
                                ? 'GIRANDO...'
                                : 'INICIAR'}
                        </button>
                    </div>
                </section>
            </section>

            {isWinnerModalOpen && (
                <div
                    className="winner-modal-backdrop"
                    onClick={() =>
                        setIsWinnerModalOpen(false)
                    }
                    role="presentation"
                >
                    <div
                        className="winner-modal"
                        onClick={(event) =>
                            event.stopPropagation()
                        }
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="winner-modal-title"
                    >
                        <div
                            className="winner-icons"
                            aria-hidden="true"
                        >
                            <span>🏆</span>
                            <span>💥</span>
                            <span>⭐</span>
                        </div>

                        <p className="winner-label">
                            Ganadora de la pregunta
                        </p>

                        <h2 id="winner-modal-title">
                            {winnerName}
                        </h2>

                        <p className="winner-message">
                            Prepárate para responder.
                        </p>

                        <button
                            type="button"
                            className="winner-close-button"
                            onClick={() =>
                                setIsWinnerModalOpen(false)
                            }
                        >
                            Cerrar
                        </button>
                    </div>
                </div>
            )}
        </main>
    )
}

export default App