/**
 * Test-only: what the visual specs read of a painted screen's markup alike: its inline styles, which name no colour, since every colour
 * comes from the inlined tokens, and the elements a label names.
 */
import { type MarkupElement, MarkupTree } from './MarkupTree.ts';

/** A colour written as a value: what only tokens.css may hold. */
export const COLOUR_VALUE = /oklch\(|rgba?\(|hsla?\(|#[0-9a-f]{3,8}\b|\bcolor:/i;

function inlineStylesOf(markup: string): string[] {
  return [...markup.matchAll(/ style="([^"]*)"/g)].map(([, style = '']) => style);
}

function elementsLabelled(scope: MarkupElement, label: string | RegExp): MarkupElement[] {
  return MarkupTree.elementsIn(scope, (element) => {
    const ariaLabel = element.attributes['aria-label'];
    return ariaLabel !== undefined && (typeof label === 'string' ? ariaLabel === label : label.test(ariaLabel));
  });
}

export const ScreenMarkupChecks = Object.freeze({ inlineStylesOf, elementsLabelled });
