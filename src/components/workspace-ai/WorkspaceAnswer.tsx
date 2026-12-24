import { useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import {
  formatWorkspaceMath,
  isWorkspaceChecklistList,
  parseWorkspaceMarkdown,
  renderWorkspaceMathML,
  tokenizeWorkspaceInline,
} from '@/lib/workspaceMarkdown.js';
import { normalizeWorkspaceAnswerForDisplay } from '@/lib/workspaceResponse.js';

type WorkspaceAnswerProps = {
  content: string;
  sourcePrompt?: string;
};

type WorkspaceChecklistProps = {
  items: string[];
  renderItem: (item: string) => ReactNode;
};

export function WorkspaceChecklist({ items, renderItem }: WorkspaceChecklistProps) {
  const [completedItems, setCompletedItems] = useState<Set<number>>(() => new Set());

  const toggleItem = (index: number) => {
    setCompletedItems((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  return (
    <ul className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#232323] px-3 sm:px-4">
      {items.map((item, index) => {
        const isCompleted = completedItems.has(index);
        const itemText = item.replace(/^\s*\[[ xX]\]\s+/, '');
        return (
          <li key={`checklist-item-${index}`} className="flex items-start gap-3 border-b border-white/[0.07] py-3 last:border-0">
            <button
              type="button"
              aria-label={`${isCompleted ? 'Mark incomplete' : 'Mark complete'}: ${itemText}`}
              aria-pressed={isCompleted}
              onClick={() => toggleItem(index)}
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${isCompleted ? 'border-white bg-white text-[#232323]' : 'border-white/35 bg-transparent text-transparent hover:border-white/70'}`}
            >
              {isCompleted && <Check aria-hidden="true" size={12} strokeWidth={2.5} />}
            </button>
            <span className={`min-w-0 flex-1 break-words [overflow-wrap:anywhere] ${isCompleted ? 'text-white/50 line-through' : 'text-white/85'}`}>
              {renderItem(itemText)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function isSafeLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string) {
  return tokenizeWorkspaceInline(text).map((token, index) => {
    const key = `${token.type}-${index}`;
    if (token.type === 'strong') return <strong key={key} className="font-semibold text-white">{token.text}</strong>;
    if (token.type === 'emphasis') return <em key={key}>{token.text}</em>;
    if (token.type === 'code') {
      return <code key={key} className="break-words rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.92em] [overflow-wrap:anywhere]">{token.text}</code>;
    }
    if (token.type === 'math') {
      const markup = renderWorkspaceMathML(token.latex);
      return markup
        ? <span key={key} role="math" aria-label={`Mathematical expression: ${token.text}`} className="fm-math-inline font-serif" dangerouslySetInnerHTML={{ __html: markup }} />
        : <span key={key} role="math" className="font-serif">{formatWorkspaceMath(token.latex) || token.text}</span>;
    }
    if (token.type === 'link' || token.type === 'image') {
      if (!isSafeLink(token.href)) return <span key={key}>{token.text}</span>;
      return <a key={key} href={token.href} target="_blank" rel="noreferrer" className="text-emerald-300 underline decoration-emerald-300/40 underline-offset-2 hover:text-emerald-200">{token.text || 'Open link'}</a>;
    }
    return token.text;
  });
}

export default function WorkspaceAnswer({ content, sourcePrompt = '' }: WorkspaceAnswerProps) {
  const normalized = normalizeWorkspaceAnswerForDisplay(content, sourcePrompt);
  const blocks = parseWorkspaceMarkdown(normalized);

  return (
    <div className="fm-assistant-content min-w-0 w-full space-y-4 break-words text-sm leading-6 text-white/85 sm:text-[15px] sm:leading-7">
      {blocks.map((block, index) => {
        const key = `${block.type}-${index}`;
        if (block.type === 'heading') {
          const Heading = block.level <= 2 ? 'h2' : block.level === 3 ? 'h3' : 'h4';
          return <Heading key={key} className="pt-2 text-base font-semibold tracking-tight text-white sm:text-lg">{renderInline(block.text)}</Heading>;
        }
        if (block.type === 'paragraph') return <p key={key} className="break-words">{renderInline(block.text)}</p>;
        if (block.type === 'list') {
          if (isWorkspaceChecklistList(sourcePrompt, blocks, index)) {
            return <WorkspaceChecklist key={key} items={block.items} renderItem={renderInline} />;
          }
          const List = block.ordered ? 'ol' : 'ul';
          return (
            <List key={key} start={block.ordered ? block.start : undefined} className={`${block.ordered ? 'list-decimal' : 'list-disc'} space-y-2 pl-6 marker:text-white/60`}>
              {block.items.map((item, itemIndex) => <li key={`${key}-${itemIndex}`} className="break-words pl-1 [overflow-wrap:anywhere]">{renderInline(item)}</li>)}
            </List>
          );
        }
        if (block.type === 'table') {
          return (
            <div key={key} className="max-w-full overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                <thead className="bg-white/[0.06] text-white">
                  <tr>{block.headers.map((header, cellIndex) => <th key={`${key}-head-${cellIndex}`} className="border-b border-white/10 px-3 py-2 font-semibold">{renderInline(header)}</th>)}</tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={`${key}-row-${rowIndex}`} className="border-b border-white/[0.07] last:border-0">
                      {block.headers.map((_, cellIndex) => <td key={`${key}-cell-${cellIndex}`} className="px-3 py-2 align-top text-white/80">{renderInline(row[cellIndex] || '')}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === 'quote') return <blockquote key={key} className="border-l-2 border-white/25 pl-4 italic text-white/70">{renderInline(block.text)}</blockquote>;
        if (block.type === 'separator') return <hr key={key} className="border-white/15" />;
        if (block.type === 'math') {
          const markup = renderWorkspaceMathML(block.latex, true);
          return markup
            ? <div key={key} role="math" aria-label={`Mathematical expression: ${formatWorkspaceMath(block.latex)}`} className="my-3 max-w-full overflow-x-auto rounded-lg border border-white/10 bg-white/[0.035] px-4 py-3 text-center" dangerouslySetInnerHTML={{ __html: markup }} />
            : <p key={key} role="math" className="my-3 overflow-x-auto rounded-lg border border-white/10 bg-white/[0.035] px-4 py-3 text-center font-serif">{formatWorkspaceMath(block.latex)}</p>;
        }
        if (block.type === 'code') {
          return (
            <div key={key} className="overflow-hidden rounded-xl border border-white/10 bg-black/25">
              {block.language && <p className="border-b border-white/10 px-3 py-1.5 text-[11px] uppercase tracking-wide text-white/45">{block.language}</p>}
              <pre className="max-w-full overflow-x-auto p-3 text-xs leading-5 text-white/85"><code>{block.text}</code></pre>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
