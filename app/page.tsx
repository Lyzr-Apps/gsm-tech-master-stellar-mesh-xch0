'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { FiSmartphone, FiCpu, FiShield, FiAlertTriangle, FiUser, FiActivity, FiSend, FiCopy, FiCheck, FiRefreshCw, FiChevronDown, FiChevronUp, FiLoader, FiMessageCircle, FiAlertOctagon, FiInfo, FiZap } from 'react-icons/fi'

// ─── Constants ───────────────────────────────────────────────────────────────

const AGENT_ID = '699c6cf73aff77bf1a4ebda3'
const AGENT_NAME = 'GSM-Tech Master Agent'

const WELCOME_MESSAGE = `Welcome to GSM-Tech Master. I'm your professional mobile software repair specialist with 15+ years of hands-on experience in GSM technology.

I can help you with:
- **Device Unlocking** (carrier, bootloader, network)
- **Firmware Flashing** (stock ROM, custom ROM, upgrade/downgrade)
- **FRP Bypass** (Factory Reset Protection)
- **IMEI Restoration** (baseband fix, no IMEI issues)
- **Remote Diagnostics** (bootloop, brick recovery)

To get started, please provide:
1. Device brand and exact model number (e.g., SM-A325F)
2. Current issue or symptoms
3. Android version (if known)
4. What you've tried already`

const QUICK_ACTIONS = [
  { label: 'Check IMEI (*#06#)', message: 'How do I check the IMEI on my device using *#06#? What information will it show?' },
  { label: 'Download Mode', message: 'How do I enter Download Mode (Odin mode) on my Samsung device?' },
  { label: 'Recovery Mode', message: 'How do I enter Recovery Mode on my Android device?' },
  { label: 'FRP Bypass', message: 'I need help with FRP bypass on my device after a factory reset.' },
  { label: 'Fix Bootloop', message: 'My device is stuck in a bootloop. How can I fix it?' },
]

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'My Samsung SM-G998B is stuck in a bootloop after a failed firmware update. Android 13. I tried clearing cache but it keeps restarting.',
  },
  {
    id: 'sample-2',
    role: 'agent',
    content: '',
    agentData: {
      message: `## Diagnostic Assessment - Samsung SM-G998B (Galaxy S21 Ultra)

### Device Identification
- **Model:** SM-G998B (Exynos 2100 variant)
- **Chipset:** Samsung Exynos 2100
- **Region:** International/European variant
- **Current OS:** Android 13 (One UI 5.x)

### Diagnosis

The bootloop after a failed firmware update is typically caused by:
1. **Corrupted system partition** - partial write during flash
2. **Mismatched firmware files** - CSC/AP/BL version conflict
3. **Corrupted boot image** - incomplete kernel update

### Recommended Solution

**Method 1: Odin Flash (Primary)**

\`\`\`
1. Download correct firmware from SamFW or Frija
2. Extract to get AP, BL, CP, CSC files
3. Boot into Download Mode:
   - Power off completely
   - Hold Volume Down + Volume Up, connect USB cable
   - Press Volume Up to confirm
\`\`\`

**Odin Settings:**
\`\`\`
- AP → AP_*.tar.md5
- BL → BL_*.tar.md5
- CP → CP_*.tar.md5
- CSC → HOME_CSC_*.tar.md5 (preserves data)
- Uncheck "Auto Reboot" initially
\`\`\`

### Risk Assessment
- **Risk Level:** Medium
- Using HOME_CSC preserves data; regular CSC wipes everything
- Incorrect BL (bootloader) file can cause **hard brick**
- Always verify firmware matches exact model + region

### Important Notes
- **Do NOT** use firmware from a different region (e.g., don't flash XEF firmware on BTU device)
- Ensure battery is above 50% before flashing
- Use original Samsung USB cable for reliable connection`,
      diagnosis: 'Bootloop caused by corrupted system partition from failed firmware update. Exynos 2100 chipset, international variant. Recoverable via Odin re-flash with correct region-matched firmware.',
      risk_level: 'Medium',
      device_info: 'Samsung SM-G998B | Galaxy S21 Ultra | Exynos 2100 | International/EU | Android 13',
    },
  },
  {
    id: 'sample-3',
    role: 'user',
    content: 'What if Odin fails? Is there another way?',
  },
  {
    id: 'sample-4',
    role: 'agent',
    content: '',
    agentData: {
      message: `## Alternative Recovery Methods

If Odin flash fails, here are fallback approaches:

### Method 2: Samsung Smart Switch Recovery

\`\`\`
1. Install Samsung Smart Switch on PC
2. Connect device in Download Mode
3. Smart Switch may detect "emergency recovery"
4. Follow on-screen prompts to reinstall firmware
\`\`\`

**Pros:** Official Samsung tool, lower risk
**Cons:** May not have latest firmware, slower

### Method 3: ADB Sideload from Recovery

\`\`\`bash
adb reboot recovery
# Navigate to "Apply update from ADB"
adb sideload update.zip
\`\`\`

**Note:** This requires a signed OTA update file, which can be difficult to source for Samsung devices.

### Method 4: Emergency Firmware Download (EDL - Last Resort)

> **WARNING:** EDL mode on Samsung is restricted. This method requires special cables and authorized access. Attempting unauthorized EDL access may permanently damage the device.

### Recommended Next Steps
1. Try **Smart Switch** first - safest alternative
2. If Smart Switch fails, retry Odin with a **fresh firmware download**
3. Verify USB cable and port - use rear USB ports on desktop PC
4. Try different Odin version (3.14.4 is most stable)`,
      diagnosis: 'Primary Odin method may fail due to USB connection issues, corrupted download, or Odin version incompatibility. Multiple fallback methods available.',
      risk_level: 'Low',
      device_info: 'Samsung SM-G998B | Galaxy S21 Ultra | Exynos 2100',
    },
  },
]

// ─── Types ───────────────────────────────────────────────────────────────────

interface AgentData {
  message: string
  diagnosis: string
  risk_level: string
  device_info: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  agentData?: AgentData
  error?: boolean
}

// ─── Colors ──────────────────────────────────────────────────────────────────

const C = {
  bg: '#0a0a0f',
  surface: '#12121a',
  surfaceElevated: '#1a1a2e',
  primary: '#6366f1',
  primaryHover: '#818cf8',
  primaryMuted: '#6366f120',
  textPrimary: '#e2e8f0',
  textSecondary: '#94a3b8',
  textMuted: '#64748b',
  userBubble: '#6366f1',
  userBubbleText: '#ffffff',
  agentBubble: '#1e1e2e',
  agentBubbleBorder: '#2a2a3e',
  border: '#1e293b',
  inputBg: '#12121a',
  inputBorder: '#2a2a3e',
  inputFocus: '#6366f1',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
  codeBlockBg: '#0d0d14',
  codeBlockBorder: '#1e293b',
}

// ─── Utility: Safe JSON parse ────────────────────────────────────────────────

function safeJsonParse(value: unknown): unknown {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}

function extractAgentData(result: Record<string, unknown> | undefined): AgentData {
  if (!result) return { message: '', diagnosis: '', risk_level: 'N/A', device_info: '' }

  const parsed = safeJsonParse(result) as Record<string, unknown>
  const msg = safeJsonParse(parsed?.message)
  const diag = safeJsonParse(parsed?.diagnosis)
  const risk = safeJsonParse(parsed?.risk_level)
  const dev = safeJsonParse(parsed?.device_info)

  return {
    message: typeof msg === 'string' ? msg : (typeof parsed?.message === 'string' ? parsed.message : ''),
    diagnosis: typeof diag === 'string' ? diag : (typeof parsed?.diagnosis === 'string' ? parsed.diagnosis : ''),
    risk_level: typeof risk === 'string' ? risk : (typeof parsed?.risk_level === 'string' ? parsed.risk_level : 'N/A'),
    device_info: typeof dev === 'string' ? dev : (typeof parsed?.device_info === 'string' ? parsed.device_info : ''),
  }
}

// ─── Markdown Renderer ──────────────────────────────────────────────────────

function formatInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = []
  let remaining = text
  let keyIdx = 0

  while (remaining.length > 0) {
    const codeMatch = remaining.match(/^`([^`]+)`/)
    if (codeMatch) {
      parts.push(
        <code key={keyIdx++} className="px-1.5 py-0.5 text-xs font-mono rounded" style={{ backgroundColor: C.codeBlockBg, color: C.primaryHover, border: `1px solid ${C.codeBlockBorder}` }}>
          {codeMatch[1]}
        </code>
      )
      remaining = remaining.slice(codeMatch[0].length)
      continue
    }

    const boldMatch = remaining.match(/^\*\*([^*]+)\*\*/)
    if (boldMatch) {
      parts.push(<strong key={keyIdx++} className="font-semibold" style={{ color: C.textPrimary }}>{boldMatch[1]}</strong>)
      remaining = remaining.slice(boldMatch[0].length)
      continue
    }

    const italicMatch = remaining.match(/^\*([^*]+)\*/)
    if (italicMatch) {
      parts.push(<em key={keyIdx++} className="italic">{italicMatch[1]}</em>)
      remaining = remaining.slice(italicMatch[0].length)
      continue
    }

    const nextSpecial = remaining.search(/[`*]/)
    if (nextSpecial === -1) {
      parts.push(remaining)
      break
    } else if (nextSpecial === 0) {
      parts.push(remaining[0])
      remaining = remaining.slice(1)
    } else {
      parts.push(remaining.slice(0, nextSpecial))
      remaining = remaining.slice(nextSpecial)
    }
  }

  return parts.length === 1 ? parts[0] : <>{parts}</>
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const success = await copyToClipboard(text)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1 px-2 py-1 text-xs font-sans transition-colors rounded"
      style={{
        color: copied ? C.success : C.textMuted,
        backgroundColor: 'transparent',
        border: 'none',
        cursor: 'pointer',
      }}
      title="Copy to clipboard"
    >
      {copied ? <FiCheck className="w-3 h-3" /> : <FiCopy className="w-3 h-3" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null

  const lines = text.split('\n')
  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim()
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++
      const codeContent = codeLines.join('\n')
      elements.push(
        <div key={`code-${i}`} className="my-3 rounded-lg overflow-hidden" style={{ border: `1px solid ${C.codeBlockBorder}`, backgroundColor: C.codeBlockBg }}>
          <div className="flex items-center justify-between px-4 py-2" style={{ borderBottom: `1px solid ${C.codeBlockBorder}`, backgroundColor: C.surface }}>
            <span className="text-xs font-mono" style={{ color: C.textMuted }}>{lang || 'code'}</span>
            <CopyButton text={codeContent} />
          </div>
          <pre className="p-4 overflow-x-auto">
            <code className="text-xs font-mono leading-relaxed" style={{ color: C.textSecondary }}>
              {codeContent}
            </code>
          </pre>
        </div>
      )
      continue
    }

    // Blockquote / Warning
    if (line.trim().startsWith('> ')) {
      const quoteText = line.trim().slice(2)
      const isWarning = quoteText.toUpperCase().includes('WARNING') || quoteText.toUpperCase().includes('CAUTION')
      elements.push(
        <div
          key={`quote-${i}`}
          className="my-3 px-4 py-3 rounded-lg flex items-start gap-2.5"
          style={{
            borderLeft: `3px solid ${isWarning ? C.danger : C.warning}`,
            backgroundColor: isWarning ? `${C.danger}10` : `${C.warning}10`,
          }}
        >
          {isWarning && <FiAlertOctagon className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: C.danger }} />}
          <span className="text-sm font-sans" style={{ color: isWarning ? '#fca5a5' : '#fde68a' }}>
            {formatInline(quoteText)}
          </span>
        </div>
      )
      i++
      continue
    }

    // Headers
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h4-${i}`} className="font-semibold text-sm mt-4 mb-1.5 font-sans" style={{ color: C.textPrimary }}>
          {line.slice(4)}
        </h4>
      )
      i++
      continue
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="font-semibold text-base mt-5 mb-2 font-sans pb-1.5" style={{ color: C.textPrimary, borderBottom: `1px solid ${C.border}` }}>
          {line.slice(3)}
        </h3>
      )
      i++
      continue
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="font-bold text-lg mt-5 mb-2 font-sans" style={{ color: C.textPrimary }}>
          {line.slice(2)}
        </h2>
      )
      i++
      continue
    }

    // Numbered list
    if (/^\d+\.\s/.test(line)) {
      elements.push(
        <div key={`ol-${i}`} className="ml-4 flex gap-2 text-sm font-sans my-0.5">
          <span className="flex-shrink-0" style={{ color: C.primary }}>{line.match(/^\d+/)?.[0]}.</span>
          <span style={{ color: C.textSecondary }}>{formatInline(line.replace(/^\d+\.\s/, ''))}</span>
        </div>
      )
      i++
      continue
    }

    // Bullet list
    if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
      const indent = line.search(/\S/)
      const content = line.trim().slice(2)
      elements.push(
        <div key={`ul-${i}`} className="flex gap-2 text-sm font-sans my-0.5" style={{ marginLeft: `${Math.max(16, indent * 8)}px` }}>
          <span className="flex-shrink-0 mt-2" style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: C.primary }} />
          <span style={{ color: C.textSecondary }}>{formatInline(content)}</span>
        </div>
      )
      i++
      continue
    }

    // Empty line
    if (!line.trim()) {
      elements.push(<div key={`empty-${i}`} className="h-2" />)
      i++
      continue
    }

    // Regular paragraph
    elements.push(
      <p key={`p-${i}`} className="text-sm font-sans leading-relaxed my-0.5" style={{ color: C.textSecondary }}>
        {formatInline(line)}
      </p>
    )
    i++
  }

  return <div className="space-y-0">{elements}</div>
}

// ─── Risk Level Badge ────────────────────────────────────────────────────────

function RiskBadge({ level }: { level: string }) {
  const normalized = (level || 'N/A').trim()

  if (normalized === 'N/A') return null

  let bgColor = C.primaryMuted
  let textColor = C.textSecondary
  let borderColor = C.border
  let icon = <FiInfo className="w-3 h-3" />

  if (normalized === 'Low') {
    bgColor = `${C.success}18`
    textColor = C.success
    borderColor = `${C.success}40`
    icon = <FiShield className="w-3 h-3" />
  } else if (normalized === 'Medium') {
    bgColor = `${C.warning}18`
    textColor = C.warning
    borderColor = `${C.warning}40`
    icon = <FiAlertTriangle className="w-3 h-3" />
  } else if (normalized === 'High') {
    bgColor = `${C.danger}18`
    textColor = C.danger
    borderColor = `${C.danger}40`
    icon = <FiAlertOctagon className="w-3 h-3" />
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-sans font-medium rounded-full"
      style={{ backgroundColor: bgColor, color: textColor, border: `1px solid ${borderColor}` }}
    >
      {icon}
      Risk: {normalized}
    </span>
  )
}

// ─── Device Info Badge ───────────────────────────────────────────────────────

function DeviceInfoBadge({ info }: { info: string }) {
  if (!info) return null
  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-sans rounded-full" style={{ backgroundColor: `${C.primary}12`, border: `1px solid ${C.primary}30`, color: C.primaryHover }}>
      <FiSmartphone className="w-3 h-3 flex-shrink-0" />
      <span>{info}</span>
    </div>
  )
}

// ─── Diagnosis Card ──────────────────────────────────────────────────────────

function DiagnosisCard({ diagnosis }: { diagnosis: string }) {
  if (!diagnosis) return null
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="mt-3 rounded-lg overflow-hidden" style={{ border: `1px solid ${C.agentBubbleBorder}`, borderLeft: `3px solid ${C.primary}` }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-sans font-medium cursor-pointer"
        style={{ color: C.primaryHover, backgroundColor: `${C.primary}08`, border: 'none' }}
      >
        <span className="flex items-center gap-2">
          <FiCpu className="w-3.5 h-3.5" />
          Diagnostic Summary
        </span>
        {expanded ? <FiChevronUp className="w-3.5 h-3.5" /> : <FiChevronDown className="w-3.5 h-3.5" />}
      </button>
      {expanded && (
        <div className="px-4 pb-3 text-sm font-sans leading-relaxed" style={{ color: C.textSecondary, borderTop: `1px solid ${C.agentBubbleBorder}` }}>
          <div className="pt-3">{diagnosis}</div>
        </div>
      )}
    </div>
  )
}

// ─── Chat Bubbles ─────────────────────────────────────────────────────────────

function UserBubble({ content }: { content: string }) {
  return (
    <div className="flex justify-end mb-4">
      <div className="flex items-end gap-2.5 max-w-[85%] sm:max-w-[75%]">
        <div className="px-4 py-3 rounded-lg rounded-br-sm" style={{ backgroundColor: C.userBubble }}>
          <p className="text-sm font-sans leading-relaxed" style={{ color: C.userBubbleText }}>{content}</p>
        </div>
        <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#334155' }}>
          <FiUser className="w-4 h-4" style={{ color: '#e2e8f0' }} />
        </div>
      </div>
    </div>
  )
}

function AgentBubble({ message }: { message: ChatMessage }) {
  const data = message.agentData
  const displayText = data?.message || message.content

  return (
    <div className="flex justify-start mb-5">
      <div className="flex items-start gap-2.5 max-w-[92%] sm:max-w-[80%]">
        <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center mt-0.5" style={{ backgroundColor: C.primary }}>
          <FiZap className="w-4 h-4" style={{ color: '#ffffff' }} />
        </div>
        <div className="flex-1 min-w-0">
          {/* Metadata row */}
          {data && (data.risk_level !== 'N/A' || data.device_info) && (
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <RiskBadge level={data.risk_level} />
              <DeviceInfoBadge info={data.device_info} />
            </div>
          )}

          {/* Main message */}
          <div className="px-4 py-3 rounded-lg rounded-bl-sm" style={{ backgroundColor: C.agentBubble, border: `1px solid ${C.agentBubbleBorder}` }}>
            {message.error ? (
              <div className="flex items-center gap-2.5 text-sm font-sans" style={{ color: '#fca5a5' }}>
                <FiAlertOctagon className="w-4 h-4 flex-shrink-0" style={{ color: C.danger }} />
                <span>{displayText}</span>
              </div>
            ) : (
              renderMarkdown(displayText)
            )}
          </div>

          {/* Diagnosis section */}
          {data?.diagnosis && <DiagnosisCard diagnosis={data.diagnosis} />}
        </div>
      </div>
    </div>
  )
}

// ─── Typing Indicator ────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex justify-start mb-5">
      <div className="flex items-start gap-2.5">
        <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: C.primary }}>
          <FiZap className="w-4 h-4 animate-pulse" style={{ color: '#ffffff' }} />
        </div>
        <div className="px-4 py-3 rounded-lg rounded-bl-sm" style={{ backgroundColor: C.agentBubble, border: `1px solid ${C.agentBubbleBorder}` }}>
          <div className="flex items-center gap-3">
            <span className="text-sm font-sans" style={{ color: C.textMuted }}>
              Analyzing your device...
            </span>
            <span className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: C.primary, animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: C.primary, animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: C.primary, animationDelay: '300ms' }} />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── ErrorBoundary ───────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center font-sans" style={{ backgroundColor: C.bg, color: C.textPrimary }}>
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-sm mb-4" style={{ color: C.textMuted }}>{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 text-sm font-sans rounded-lg cursor-pointer"
              style={{ backgroundColor: C.primary, color: '#ffffff', border: 'none' }}
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [agentInfoExpanded, setAgentInfoExpanded] = useState(false)
  const [sampleMode, setSampleMode] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // ─── Session Memory (FIX 1) ──────────────────────────────────────────────
  const sessionIdRef = useRef<string | undefined>(undefined)
  const userIdRef = useRef<string>('')

  // On mount: get or create stable user_id from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('gsm_user_id')
    if (stored) {
      userIdRef.current = stored
    } else {
      const newId = crypto.randomUUID()
      localStorage.setItem('gsm_user_id', newId)
      userIdRef.current = newId
    }
  }, [])

  // Welcome message on mount
  useEffect(() => {
    const welcomeMsg: ChatMessage = {
      id: 'welcome',
      role: 'agent',
      content: WELCOME_MESSAGE,
      agentData: {
        message: WELCOME_MESSAGE,
        diagnosis: '',
        risk_level: 'N/A',
        device_info: '',
      },
    }
    setMessages([welcomeMsg])
  }, [])

  // Handle sample mode toggle
  useEffect(() => {
    if (sampleMode) {
      const welcomeMsg: ChatMessage = {
        id: 'welcome',
        role: 'agent',
        content: WELCOME_MESSAGE,
        agentData: {
          message: WELCOME_MESSAGE,
          diagnosis: '',
          risk_level: 'N/A',
          device_info: '',
        },
      }
      setMessages([welcomeMsg, ...SAMPLE_MESSAGES])
    } else {
      const welcomeMsg: ChatMessage = {
        id: 'welcome',
        role: 'agent',
        content: WELCOME_MESSAGE,
        agentData: {
          message: WELCOME_MESSAGE,
          diagnosis: '',
          risk_level: 'N/A',
          device_info: '',
        },
      }
      setMessages([welcomeMsg])
    }
  }, [sampleMode])

  // Auto scroll
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, loading, scrollToBottom])

  // New chat handler
  const handleNewChat = () => {
    sessionIdRef.current = undefined
    setSampleMode(false)
    const welcomeMsg: ChatMessage = {
      id: 'welcome',
      role: 'agent',
      content: WELCOME_MESSAGE,
      agentData: {
        message: WELCOME_MESSAGE,
        diagnosis: '',
        risk_level: 'N/A',
        device_info: '',
      },
    }
    setMessages([welcomeMsg])
    setInput('')
  }

  // Send message
  const handleSend = async () => {
    const trimmed = input.trim()
    if (!trimmed || loading) return

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    }

    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)
    setActiveAgentId(AGENT_ID)

    // Reset textarea height
    if (inputRef.current) {
      inputRef.current.style.height = '44px'
    }

    try {
      const result = await callAIAgent(trimmed, AGENT_ID, {
        user_id: userIdRef.current,
        session_id: sessionIdRef.current, // undefined on first call, server-returned after
      })

      if (result.success) {
        // Capture server session for continuity (FIX 1)
        if (result.session_id) {
          sessionIdRef.current = result.session_id
        }
        if (result.user_id) {
          userIdRef.current = result.user_id
        }

        const agentData = extractAgentData(result?.response?.result as Record<string, unknown> | undefined)

        // If message is empty, try to get text from response.message
        if (!agentData.message) {
          agentData.message = result?.response?.message || 'Response received but no content was returned.'
        }

        const agentMsg: ChatMessage = {
          id: `agent-${Date.now()}`,
          role: 'agent',
          content: agentData.message,
          agentData,
        }
        setMessages(prev => [...prev, agentMsg])
      } else {
        const errorMsg: ChatMessage = {
          id: `error-${Date.now()}`,
          role: 'agent',
          content: result?.error || 'Connection error. Please try again.',
          error: true,
        }
        setMessages(prev => [...prev, errorMsg])
      }
    } catch {
      const errorMsg: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'agent',
        content: 'Network error. Please check your connection and try again.',
        error: true,
      }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  // Handle key press
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  // Handle quick action
  const handleQuickAction = (message: string) => {
    setInput(message)
    inputRef.current?.focus()
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col font-sans" style={{ backgroundColor: C.bg, color: C.textPrimary }}>
        {/* ─── Header ────────────────────────────────────────────────── */}
        <header
          className="flex-shrink-0 px-4 sm:px-6 py-3 flex items-center justify-between shadow-lg"
          style={{
            backgroundColor: `${C.surface}e6`,
            borderBottom: `1px solid ${C.border}`,
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: C.primary, boxShadow: `0 0 20px ${C.primary}40` }}>
              <FiZap className="w-4.5 h-4.5" style={{ color: '#ffffff' }} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold" style={{ color: C.textPrimary }}>
                  GSM-Tech Master
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeAgentId ? C.primary : C.success, boxShadow: activeAgentId ? `0 0 8px ${C.primary}` : `0 0 8px ${C.success}60` }} />
                  <span className="text-xs" style={{ color: C.textMuted }}>
                    {activeAgentId ? 'Processing' : 'Online'}
                  </span>
                </span>
              </div>
              <p className="text-xs hidden sm:block" style={{ color: C.textMuted }}>
                Mobile Software Repair Specialist
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Sample Data Toggle */}
            <button
              onClick={() => setSampleMode(!sampleMode)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans rounded-lg transition-colors cursor-pointer"
              style={{
                backgroundColor: sampleMode ? `${C.primary}20` : 'transparent',
                color: sampleMode ? C.primaryHover : C.textMuted,
                border: `1px solid ${sampleMode ? C.primary + '50' : C.border}`,
              }}
            >
              <FiActivity className="w-3 h-3" />
              <span className="hidden sm:inline">Sample</span>
            </button>

            {/* New Chat Button */}
            <button
              onClick={handleNewChat}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans rounded-lg transition-colors cursor-pointer"
              style={{
                backgroundColor: 'transparent',
                color: C.textMuted,
                border: `1px solid ${C.border}`,
              }}
              title="New chat"
            >
              <FiRefreshCw className="w-3 h-3" />
              <span className="hidden sm:inline">New Chat</span>
            </button>
          </div>
        </header>

        {/* ─── Chat Area ─────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto" style={{ backgroundColor: C.bg }}>
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
            {messages.map(msg =>
              msg.role === 'user' ? (
                <UserBubble key={msg.id} content={msg.content} />
              ) : (
                <AgentBubble key={msg.id} message={msg} />
              )
            )}

            {loading && <TypingIndicator />}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* ─── Quick Actions ─────────────────────────────────────────── */}
        <div className="flex-shrink-0 px-4 sm:px-6 py-2.5" style={{ backgroundColor: C.surface, borderTop: `1px solid ${C.border}` }}>
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {QUICK_ACTIONS.map((action, idx) => (
                <button
                  key={idx}
                  onClick={() => handleQuickAction(action.message)}
                  disabled={loading}
                  className="flex-shrink-0 px-3 py-1.5 text-xs font-sans rounded-full transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'transparent',
                    border: `1px solid ${C.agentBubbleBorder}`,
                    color: C.textSecondary,
                  }}
                  onMouseEnter={e => {
                    if (!loading) {
                      e.currentTarget.style.borderColor = C.primary
                      e.currentTarget.style.color = C.primaryHover
                      e.currentTarget.style.backgroundColor = `${C.primary}10`
                    }
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = C.agentBubbleBorder
                    e.currentTarget.style.color = C.textSecondary
                    e.currentTarget.style.backgroundColor = 'transparent'
                  }}
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ─── Input Bar ─────────────────────────────────────────────── */}
        <div className="flex-shrink-0 px-4 sm:px-6 py-3" style={{ backgroundColor: C.surface, borderTop: `1px solid ${C.border}` }}>
          <div className="max-w-4xl mx-auto flex items-end gap-3">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe your device issue..."
                disabled={loading}
                rows={1}
                className="w-full px-4 py-3 text-sm font-sans rounded-xl resize-none focus:outline-none transition-colors disabled:opacity-50"
                style={{
                  backgroundColor: C.inputBg,
                  border: `1px solid ${C.inputBorder}`,
                  color: C.textPrimary,
                  caretColor: C.primary,
                  minHeight: '44px',
                  maxHeight: '140px',
                }}
                onFocus={e => {
                  e.currentTarget.style.borderColor = C.inputFocus
                  e.currentTarget.style.boxShadow = `0 0 0 2px ${C.primary}25`
                }}
                onBlur={e => {
                  e.currentTarget.style.borderColor = C.inputBorder
                  e.currentTarget.style.boxShadow = 'none'
                }}
                onInput={e => {
                  const target = e.target as HTMLTextAreaElement
                  target.style.height = '44px'
                  target.style.height = `${Math.min(target.scrollHeight, 140)}px`
                }}
              />
            </div>
            <button
              onClick={handleSend}
              disabled={!input.trim() || loading}
              className="flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              style={{
                backgroundColor: input.trim() && !loading ? C.primary : C.surfaceElevated,
                border: 'none',
                color: input.trim() && !loading ? '#ffffff' : C.textMuted,
                boxShadow: input.trim() && !loading ? `0 0 16px ${C.primary}40` : 'none',
              }}
            >
              {loading ? (
                <FiLoader className="w-5 h-5 animate-spin" />
              ) : (
                <FiSend className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* ─── Agent Info Footer ──────────────────────────────────────── */}
        <div className="flex-shrink-0" style={{ backgroundColor: C.surface, borderTop: `1px solid ${C.border}` }}>
          <button
            onClick={() => setAgentInfoExpanded(!agentInfoExpanded)}
            className="w-full flex items-center justify-between px-4 sm:px-6 py-2 text-xs font-sans cursor-pointer"
            style={{ backgroundColor: 'transparent', border: 'none', color: C.textMuted }}
          >
            <span className="flex items-center gap-1.5">
              <FiMessageCircle className="w-3 h-3" />
              Agent Info
            </span>
            {agentInfoExpanded ? <FiChevronDown className="w-3 h-3" /> : <FiChevronUp className="w-3 h-3" />}
          </button>
          {agentInfoExpanded && (
            <div className="px-4 sm:px-6 pb-3" style={{ borderTop: `1px solid ${C.border}` }}>
              <div className="flex flex-wrap items-center gap-3 pt-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeAgentId ? C.primary : C.success }} />
                  <span className="text-xs font-sans font-medium" style={{ color: C.textSecondary }}>
                    {AGENT_NAME}
                  </span>
                </div>
                <span className="text-xs font-sans px-2 py-0.5 rounded-full" style={{ backgroundColor: `${C.primary}15`, color: C.primaryHover, border: `1px solid ${C.primary}30` }}>
                  JSON Agent
                </span>
                <span className="text-xs font-sans" style={{ color: C.textMuted }}>
                  ID: {AGENT_ID.slice(0, 8)}...
                </span>
              </div>
              <p className="mt-1.5 text-xs font-sans leading-relaxed" style={{ color: C.textMuted }}>
                Expert mobile software repair specialist. Diagnostics, firmware flashing, FRP bypass, IMEI restoration, and device unlocking.
              </p>
            </div>
          )}
        </div>
      </div>
    </ErrorBoundary>
  )
}
