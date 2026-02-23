'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { VscTerminal, VscSend, VscCopy, VscCheck, VscWarning, VscInfo, VscChevronDown, VscChevronUp, VscCircleFilled, VscLoading } from 'react-icons/vsc'
import { FiSmartphone, FiCpu, FiShield, FiAlertTriangle, FiUser, FiActivity } from 'react-icons/fi'

// ─── Constants ───────────────────────────────────────────────────────────────

const AGENT_ID = '699c6cf73aff77bf1a4ebda3'
const AGENT_NAME = 'GSM-Tech Master Agent'

const THEME_VARS = {
  '--background': '30 20% 3%',
  '--foreground': '40 100% 50%',
  '--card': '30 18% 5%',
  '--card-foreground': '40 100% 50%',
  '--primary': '40 100% 45%',
  '--primary-foreground': '30 20% 3%',
  '--secondary': '35 25% 10%',
  '--secondary-foreground': '40 90% 55%',
  '--accent': '35 100% 40%',
  '--accent-foreground': '30 20% 3%',
  '--destructive': '0 100% 50%',
  '--muted': '35 20% 12%',
  '--muted-foreground': '40 60% 35%',
  '--border': '40 50% 20%',
  '--input': '35 30% 15%',
  '--ring': '40 100% 45%',
  '--popover': '30 15% 7%',
  '--radius': '0rem',
} as React.CSSProperties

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
  { label: 'Enter Download Mode', message: 'How do I enter Download Mode (Odin mode) on my Samsung device?' },
  { label: 'Enter Recovery Mode', message: 'How do I enter Recovery Mode on my Android device?' },
  { label: 'FRP Bypass Guide', message: 'I need help with FRP bypass on my device after a factory reset.' },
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
  // Handle **bold**, `code`, and regular text
  const parts: React.ReactNode[] = []
  let remaining = text
  let keyIdx = 0

  while (remaining.length > 0) {
    // Check for inline code first
    const codeMatch = remaining.match(/^`([^`]+)`/)
    if (codeMatch) {
      parts.push(
        <code key={keyIdx++} className="px-1.5 py-0.5 text-xs font-mono rounded-none" style={{ backgroundColor: 'hsl(35 30% 15%)', color: 'hsl(40 100% 60%)' }}>
          {codeMatch[1]}
        </code>
      )
      remaining = remaining.slice(codeMatch[0].length)
      continue
    }

    // Check for bold
    const boldMatch = remaining.match(/^\*\*([^*]+)\*\*/)
    if (boldMatch) {
      parts.push(<strong key={keyIdx++} className="font-bold" style={{ color: 'hsl(40 100% 55%)' }}>{boldMatch[1]}</strong>)
      remaining = remaining.slice(boldMatch[0].length)
      continue
    }

    // Check for italic
    const italicMatch = remaining.match(/^\*([^*]+)\*/)
    if (italicMatch) {
      parts.push(<em key={keyIdx++} className="italic">{italicMatch[1]}</em>)
      remaining = remaining.slice(italicMatch[0].length)
      continue
    }

    // Regular character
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
      className="flex items-center gap-1 px-2 py-1 text-xs font-mono tracking-wider transition-colors"
      style={{
        color: copied ? 'hsl(120 60% 50%)' : 'hsl(40 60% 35%)',
        backgroundColor: 'transparent',
        border: 'none',
        cursor: 'pointer',
      }}
      title="Copy to clipboard"
    >
      {copied ? <VscCheck className="w-3 h-3" /> : <VscCopy className="w-3 h-3" />}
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
      i++ // skip closing ```
      const codeContent = codeLines.join('\n')
      elements.push(
        <div key={`code-${i}`} className="my-2 rounded-none border" style={{ borderColor: 'hsl(40 50% 20%)', backgroundColor: 'hsl(30 20% 3%)' }}>
          <div className="flex items-center justify-between px-3 py-1.5 border-b" style={{ borderColor: 'hsl(40 50% 20%)', backgroundColor: 'hsl(35 25% 10%)' }}>
            <span className="text-xs font-mono tracking-wider" style={{ color: 'hsl(40 60% 35%)' }}>{lang || 'terminal'}</span>
            <CopyButton text={codeContent} />
          </div>
          <pre className="p-3 overflow-x-auto">
            <code className="text-xs font-mono leading-relaxed tracking-wider" style={{ color: 'hsl(40 90% 55%)' }}>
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
          className="my-2 px-3 py-2 border-l-2 flex items-start gap-2"
          style={{
            borderColor: isWarning ? 'hsl(0 100% 50%)' : 'hsl(40 100% 45%)',
            backgroundColor: isWarning ? 'hsla(0, 100%, 50%, 0.08)' : 'hsla(40, 100%, 45%, 0.05)',
          }}
        >
          {isWarning && <VscWarning className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: 'hsl(0 100% 50%)' }} />}
          <span className="text-xs font-mono tracking-wider" style={{ color: isWarning ? 'hsl(0 80% 60%)' : 'hsl(40 80% 50%)' }}>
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
        <h4 key={`h4-${i}`} className="font-bold text-xs mt-4 mb-1 font-mono tracking-wider uppercase" style={{ color: 'hsl(40 100% 50%)' }}>
          {'// '}{line.slice(4)}
        </h4>
      )
      i++
      continue
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="font-bold text-sm mt-4 mb-1.5 font-mono tracking-wider uppercase border-b pb-1" style={{ color: 'hsl(40 100% 50%)', borderColor: 'hsl(40 50% 20%)' }}>
          {line.slice(3)}
        </h3>
      )
      i++
      continue
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="font-bold text-base mt-4 mb-2 font-mono tracking-wider uppercase" style={{ color: 'hsl(40 100% 55%)' }}>
          {line.slice(2)}
        </h2>
      )
      i++
      continue
    }

    // Numbered list
    if (/^\d+\.\s/.test(line)) {
      elements.push(
        <div key={`ol-${i}`} className="ml-4 flex gap-2 text-xs font-mono tracking-wider my-0.5">
          <span style={{ color: 'hsl(40 100% 45%)' }}>{line.match(/^\d+/)?.[0]}.</span>
          <span style={{ color: 'hsl(40 80% 45%)' }}>{formatInline(line.replace(/^\d+\.\s/, ''))}</span>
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
        <div key={`ul-${i}`} className="flex gap-2 text-xs font-mono tracking-wider my-0.5" style={{ marginLeft: `${Math.max(16, indent * 8)}px` }}>
          <span style={{ color: 'hsl(40 100% 45%)' }}>{'>'}</span>
          <span style={{ color: 'hsl(40 80% 45%)' }}>{formatInline(content)}</span>
        </div>
      )
      i++
      continue
    }

    // Empty line
    if (!line.trim()) {
      elements.push(<div key={`empty-${i}`} className="h-1.5" />)
      i++
      continue
    }

    // Regular paragraph
    elements.push(
      <p key={`p-${i}`} className="text-xs font-mono tracking-wider leading-relaxed my-0.5" style={{ color: 'hsl(40 80% 45%)' }}>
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
  let bgColor = 'hsl(35 25% 10%)'
  let textColor = 'hsl(40 60% 35%)'
  let borderColor = 'hsl(40 50% 20%)'
  let icon = <VscInfo className="w-3 h-3" />

  if (normalized === 'Low') {
    bgColor = 'hsla(80, 60%, 30%, 0.2)'
    textColor = 'hsl(80 60% 45%)'
    borderColor = 'hsl(80 40% 30%)'
    icon = <FiShield className="w-3 h-3" />
  } else if (normalized === 'Medium') {
    bgColor = 'hsla(40, 80%, 40%, 0.15)'
    textColor = 'hsl(40 90% 50%)'
    borderColor = 'hsl(40 70% 35%)'
    icon = <FiAlertTriangle className="w-3 h-3" />
  } else if (normalized === 'High') {
    bgColor = 'hsla(0, 80%, 45%, 0.2)'
    textColor = 'hsl(0 80% 55%)'
    borderColor = 'hsl(0 60% 35%)'
    icon = <VscWarning className="w-3 h-3" />
  }

  if (normalized === 'N/A') return null

  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-mono tracking-wider rounded-none border"
      style={{ backgroundColor: bgColor, color: textColor, borderColor }}
    >
      {icon}
      RISK: {normalized.toUpperCase()}
    </span>
  )
}

// ─── Device Info Badge ───────────────────────────────────────────────────────

function DeviceInfoBadge({ info }: { info: string }) {
  if (!info) return null
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-mono tracking-wider rounded-none border" style={{ backgroundColor: 'hsla(40, 100%, 45%, 0.05)', borderColor: 'hsl(40 50% 20%)', color: 'hsl(40 80% 45%)' }}>
      <FiSmartphone className="w-3 h-3 flex-shrink-0" style={{ color: 'hsl(40 100% 45%)' }} />
      <span>{info}</span>
    </div>
  )
}

// ─── Diagnosis Card ──────────────────────────────────────────────────────────

function DiagnosisCard({ diagnosis }: { diagnosis: string }) {
  if (!diagnosis) return null
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="mt-2 border rounded-none" style={{ borderColor: 'hsl(40 50% 20%)', backgroundColor: 'hsla(40, 100%, 45%, 0.03)' }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-3 py-2 text-xs font-mono tracking-wider cursor-pointer"
        style={{ color: 'hsl(40 100% 50%)', backgroundColor: 'transparent', border: 'none' }}
      >
        <span className="flex items-center gap-1.5">
          <FiCpu className="w-3 h-3" />
          DIAGNOSTIC SUMMARY
        </span>
        {expanded ? <VscChevronUp className="w-3 h-3" /> : <VscChevronDown className="w-3 h-3" />}
      </button>
      {expanded && (
        <div className="px-3 pb-2 text-xs font-mono tracking-wider leading-relaxed" style={{ color: 'hsl(40 70% 40%)', borderTop: '1px solid hsl(40 50% 20%)' }}>
          <div className="pt-2">{diagnosis}</div>
        </div>
      )}
    </div>
  )
}

// ─── Chat Bubble ─────────────────────────────────────────────────────────────

function UserBubble({ content }: { content: string }) {
  return (
    <div className="flex justify-end mb-3">
      <div className="max-w-[75%] flex items-start gap-2">
        <div className="px-3 py-2 rounded-none border" style={{ backgroundColor: 'hsla(40, 100%, 45%, 0.1)', borderColor: 'hsl(40 50% 20%)' }}>
          <p className="text-xs font-mono tracking-wider leading-relaxed" style={{ color: 'hsl(40 90% 50%)' }}>{content}</p>
        </div>
        <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-none border" style={{ borderColor: 'hsl(40 50% 20%)', backgroundColor: 'hsl(35 25% 10%)' }}>
          <FiUser className="w-3 h-3" style={{ color: 'hsl(40 100% 45%)' }} />
        </div>
      </div>
    </div>
  )
}

function AgentBubble({ message }: { message: ChatMessage }) {
  const data = message.agentData
  const displayText = data?.message || message.content

  return (
    <div className="flex justify-start mb-4">
      <div className="max-w-[80%] flex items-start gap-2">
        <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-none border" style={{ borderColor: 'hsl(40 50% 20%)', backgroundColor: 'hsl(35 25% 10%)' }}>
          <VscTerminal className="w-3 h-3" style={{ color: 'hsl(40 100% 45%)' }} />
        </div>
        <div className="flex-1 min-w-0">
          {/* Metadata row */}
          {data && (data.risk_level !== 'N/A' || data.device_info) && (
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <RiskBadge level={data.risk_level} />
              <DeviceInfoBadge info={data.device_info} />
            </div>
          )}

          {/* Main message */}
          <div className="px-3 py-2 rounded-none border" style={{ borderColor: 'hsl(40 50% 20%)', backgroundColor: 'hsl(30 18% 5%)' }}>
            {message.error ? (
              <div className="flex items-center gap-2 text-xs font-mono tracking-wider" style={{ color: 'hsl(0 80% 55%)' }}>
                <VscWarning className="w-3 h-3 flex-shrink-0" />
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
    <div className="flex justify-start mb-4">
      <div className="flex items-start gap-2">
        <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-none border" style={{ borderColor: 'hsl(40 50% 20%)', backgroundColor: 'hsl(35 25% 10%)' }}>
          <VscTerminal className="w-3 h-3 animate-pulse" style={{ color: 'hsl(40 100% 45%)' }} />
        </div>
        <div className="px-3 py-2 rounded-none border" style={{ borderColor: 'hsl(40 50% 20%)', backgroundColor: 'hsl(30 18% 5%)' }}>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono tracking-wider" style={{ color: 'hsl(40 60% 35%)' }}>
              GSM-Tech Master is analyzing
            </span>
            <span className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(40 100% 45%)', animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(40 100% 45%)', animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(40 100% 45%)', animationDelay: '300ms' }} />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Agent Status ────────────────────────────────────────────────────────────

function AgentStatus({ isActive }: { isActive: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <VscCircleFilled
        className={`w-2 h-2 ${isActive ? 'animate-pulse' : ''}`}
        style={{ color: isActive ? 'hsl(40 100% 50%)' : 'hsl(120 60% 40%)' }}
      />
      <span className="text-xs font-mono tracking-wider" style={{ color: 'hsl(40 60% 35%)' }}>
        {isActive ? 'PROCESSING' : 'ONLINE'}
      </span>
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
        <div className="min-h-screen flex items-center justify-center font-mono" style={{ backgroundColor: 'hsl(30 20% 3%)', color: 'hsl(40 100% 50%)' }}>
          <div className="text-center p-8 max-w-md">
            <h2 className="text-sm font-bold mb-2 tracking-wider uppercase">// SYSTEM ERROR</h2>
            <p className="text-xs mb-4 tracking-wider" style={{ color: 'hsl(40 60% 35%)' }}>{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 text-xs font-mono tracking-wider rounded-none border cursor-pointer"
              style={{ backgroundColor: 'hsl(40 100% 45%)', color: 'hsl(30 20% 3%)', borderColor: 'hsl(40 100% 45%)' }}
            >
              RETRY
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
  const [sampleMode, setSampleMode] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [agentInfoExpanded, setAgentInfoExpanded] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Generate session ID on mount
  useEffect(() => {
    setSessionId(`gsm-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`)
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

    try {
      const result = await callAIAgent(trimmed, AGENT_ID, { session_id: sessionId })

      if (result.success) {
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
      <div style={THEME_VARS} className="min-h-screen flex flex-col font-mono" data-theme="terminal-amber">
        {/* ─── Header ────────────────────────────────────────────────── */}
        <header
          className="flex-shrink-0 border-b px-4 py-2.5 flex items-center justify-between"
          style={{ backgroundColor: 'hsl(30 18% 5%)', borderColor: 'hsl(40 50% 20%)' }}
        >
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <VscTerminal className="w-5 h-5" style={{ color: 'hsl(40 100% 50%)' }} />
              <span className="text-sm font-bold tracking-wider uppercase" style={{ color: 'hsl(40 100% 50%)' }}>
                GSM-Tech Master
              </span>
            </div>
            <span className="text-xs tracking-wider hidden sm:inline" style={{ color: 'hsl(40 60% 35%)' }}>
              // Mobile Software Repair Terminal
            </span>
          </div>

          <div className="flex items-center gap-4">
            <AgentStatus isActive={loading} />

            <div className="flex items-center gap-2">
              <label className="text-xs font-mono tracking-wider cursor-pointer" style={{ color: 'hsl(40 60% 35%)' }}>
                Sample Data
              </label>
              <Switch
                checked={sampleMode}
                onCheckedChange={setSampleMode}
              />
            </div>
          </div>
        </header>

        {/* ─── Chat Area ─────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto" style={{ backgroundColor: 'hsl(30 20% 3%)' }}>
          <div className="max-w-3xl mx-auto px-4 py-4">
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
        <div className="flex-shrink-0 border-t px-4 py-2" style={{ backgroundColor: 'hsl(30 18% 5%)', borderColor: 'hsl(40 50% 20%)' }}>
          <div className="max-w-3xl mx-auto">
            <ScrollArea className="w-full">
              <div className="flex items-center gap-2 pb-1">
                <span className="text-xs tracking-wider flex-shrink-0" style={{ color: 'hsl(40 60% 35%)' }}>
                  {'> '}QUICK:
                </span>
                {QUICK_ACTIONS.map((action, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleQuickAction(action.message)}
                    disabled={loading}
                    className="flex-shrink-0 px-2 py-1 text-xs font-mono tracking-wider border rounded-none transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: 'hsl(35 25% 10%)',
                      borderColor: 'hsl(40 50% 20%)',
                      color: 'hsl(40 90% 55%)',
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.backgroundColor = 'hsl(40 100% 45%)'
                      e.currentTarget.style.color = 'hsl(30 20% 3%)'
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.backgroundColor = 'hsl(35 25% 10%)'
                      e.currentTarget.style.color = 'hsl(40 90% 55%)'
                    }}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>

        {/* ─── Input Bar ─────────────────────────────────────────────── */}
        <div className="flex-shrink-0 border-t px-4 py-3" style={{ backgroundColor: 'hsl(30 18% 5%)', borderColor: 'hsl(40 50% 20%)' }}>
          <div className="max-w-3xl mx-auto flex items-end gap-2">
            <div className="flex-1 relative">
              <span className="absolute left-3 top-2.5 text-xs font-mono tracking-wider" style={{ color: 'hsl(40 100% 45%)' }}>
                {'>_'}
              </span>
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe your device issue..."
                disabled={loading}
                rows={1}
                className="w-full pl-10 pr-3 py-2 text-xs font-mono tracking-wider rounded-none border resize-none focus:outline-none focus:ring-1 disabled:opacity-50"
                style={{
                  backgroundColor: 'hsl(35 30% 15%)',
                  borderColor: 'hsl(40 50% 20%)',
                  color: 'hsl(40 90% 55%)',
                  caretColor: 'hsl(40 100% 50%)',
                  minHeight: '36px',
                  maxHeight: '120px',
                }}
                onInput={e => {
                  const target = e.target as HTMLTextAreaElement
                  target.style.height = '36px'
                  target.style.height = `${Math.min(target.scrollHeight, 120)}px`
                }}
              />
            </div>
            <button
              onClick={handleSend}
              disabled={!input.trim() || loading}
              className="flex-shrink-0 px-3 py-2 text-xs font-mono tracking-wider rounded-none border transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              style={{
                backgroundColor: input.trim() && !loading ? 'hsl(40 100% 45%)' : 'hsl(35 25% 10%)',
                borderColor: 'hsl(40 50% 20%)',
                color: input.trim() && !loading ? 'hsl(30 20% 3%)' : 'hsl(40 60% 35%)',
              }}
            >
              {loading ? (
                <VscLoading className="w-4 h-4 animate-spin" />
              ) : (
                <VscSend className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* ─── Agent Info Footer ──────────────────────────────────────── */}
        <div className="flex-shrink-0 border-t" style={{ backgroundColor: 'hsl(30 18% 5%)', borderColor: 'hsl(40 50% 20%)' }}>
          <button
            onClick={() => setAgentInfoExpanded(!agentInfoExpanded)}
            className="w-full flex items-center justify-between px-4 py-1.5 text-xs font-mono tracking-wider cursor-pointer"
            style={{ backgroundColor: 'transparent', border: 'none', color: 'hsl(40 60% 35%)' }}
          >
            <span className="flex items-center gap-1.5">
              <FiActivity className="w-3 h-3" />
              SYSTEM INFO
            </span>
            {agentInfoExpanded ? <VscChevronDown className="w-3 h-3" /> : <VscChevronUp className="w-3 h-3" />}
          </button>
          {agentInfoExpanded && (
            <div className="px-4 pb-2 border-t" style={{ borderColor: 'hsl(40 50% 20%)' }}>
              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center gap-1.5">
                  <VscCircleFilled className="w-2 h-2" style={{ color: activeAgentId ? 'hsl(40 100% 50%)' : 'hsl(120 60% 40%)' }} />
                  <span className="text-xs font-mono tracking-wider" style={{ color: 'hsl(40 80% 45%)' }}>
                    {AGENT_NAME}
                  </span>
                </div>
                <Badge variant="outline" className="text-xs font-mono tracking-wider rounded-none px-1.5 py-0" style={{ borderColor: 'hsl(40 50% 20%)', color: 'hsl(40 60% 35%)' }}>
                  JSON Agent
                </Badge>
                <span className="text-xs font-mono tracking-wider" style={{ color: 'hsl(40 40% 30%)' }}>
                  ID: {AGENT_ID.slice(0, 8)}...
                </span>
              </div>
              <p className="mt-1 text-xs font-mono tracking-wider" style={{ color: 'hsl(40 40% 30%)' }}>
                Expert mobile software repair specialist. Diagnostics, firmware flashing, FRP bypass, IMEI restoration, and device unlocking.
              </p>
            </div>
          )}
        </div>
      </div>
    </ErrorBoundary>
  )
}
