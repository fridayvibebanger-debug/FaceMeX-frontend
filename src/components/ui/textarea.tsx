import * as React from "react"

import { cn } from "@/lib/utils"

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  autoGrow?: boolean
  autoGrowMaxHeight?: number
  enterToSend?: boolean
  onEnterSend?: () => void
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({
    autoGrow = true,
    autoGrowMaxHeight = 240,
    className,
    defaultValue,
    enterToSend = false,
    onEnterSend,
    onInput,
    onKeyDown,
    style,
    value,
    ...props
  }, forwardedRef) => {
    const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)

    const resizeTextarea = React.useCallback(() => {
      const textarea = textareaRef.current
      if (!autoGrow || !textarea) return

      const computedStyle = window.getComputedStyle(textarea)
      const borderHeight =
        (Number.parseFloat(computedStyle.borderTopWidth) || 0) +
        (Number.parseFloat(computedStyle.borderBottomWidth) || 0)
      const minHeight = Number.parseFloat(computedStyle.minHeight) || 0
      const cssMaxHeight = Number.parseFloat(computedStyle.maxHeight)
      const viewportMaxHeight =
        window.innerWidth < 768 ? Math.min(autoGrowMaxHeight, 144) : autoGrowMaxHeight
      const maxHeight = Math.min(
        viewportMaxHeight,
        Number.isFinite(cssMaxHeight) ? cssMaxHeight : autoGrowMaxHeight,
      )

      textarea.style.boxSizing = "border-box"
      textarea.style.height = "auto"
      const naturalHeight = textarea.scrollHeight + borderHeight
      textarea.style.height = `${Math.max(minHeight, Math.min(naturalHeight, maxHeight))}px`
      textarea.style.maxHeight = `${maxHeight}px`
      textarea.style.overflowY = naturalHeight > maxHeight ? "auto" : "hidden"
    }, [autoGrow, autoGrowMaxHeight])

    const setTextareaRef = React.useCallback(
      (element: HTMLTextAreaElement | null) => {
        textareaRef.current = element
        if (typeof forwardedRef === "function") {
          forwardedRef(element)
        } else if (forwardedRef) {
          forwardedRef.current = element
        }
      },
      [forwardedRef],
    )

    React.useLayoutEffect(() => {
      if (!autoGrow) return
      const textarea = textareaRef.current
      if (!textarea) return
      resizeTextarea()
      window.addEventListener("resize", resizeTextarea)
      let observedWidth = textarea.getBoundingClientRect().width
      const resizeObserver =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver((entries) => {
              const nextWidth = entries[0]?.contentRect.width
              if (nextWidth !== undefined && nextWidth !== observedWidth) {
                observedWidth = nextWidth
                resizeTextarea()
              }
            })
      resizeObserver?.observe(textarea)
      return () => {
        window.removeEventListener("resize", resizeTextarea)
        resizeObserver.disconnect()
      }
    }, [autoGrow, className, defaultValue, resizeTextarea, style, value])

    const handleInput = (event: React.FormEvent<HTMLTextAreaElement>) => {
      resizeTextarea()
      onInput?.(event)
    }

    const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      onKeyDown?.(event)
      if (
        !event.defaultPrevented &&
        enterToSend &&
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.nativeEvent.isComposing
      ) {
        event.preventDefault()
        if (onEnterSend) {
          onEnterSend()
        } else {
          event.currentTarget.form?.requestSubmit()
        }
      }
    }

    return (
      <textarea
        className={cn(
          "flex min-h-[60px] w-full rounded-2xl border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={setTextareaRef}
        value={value}
        defaultValue={defaultValue}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        style={style}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
