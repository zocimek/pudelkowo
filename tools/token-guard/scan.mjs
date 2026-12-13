import assert from 'node:assert/strict'
// Independent fixture transcribed from .ai/design/tokens.md.
import contract from './contract.json' with { type: 'json' }
import postcss from 'guard-postcss'
import { parse as parseJs } from 'guard-babel'
import { parse as parseHtml } from 'parse5'
import { createProcessor } from '@mdx-js/mdx'
import {
  structuralClasses,
  structuralDeclarations,
  componentClasses,
  exceptions,
} from './policy.mjs'

export const tokensPath = 'src/design-system/styles/tokens.css'
export const isUiFile = (path) =>
  path === 'index.html' ||
  /^(src|stories|\.storybook)\/.*\.(?:css|html|[cm]?[jt]sx?|mdx)$/.test(path)

export function createPolicy(tokens) {
  const roles = new Set()
  const utilities = new Set()
  const actual = {}
  postcss.parse(tokens).walkDecls((d) => {
    if (!d.prop.startsWith('--')) return
    const name = d.prop.slice(2)
    const ancestors = []
    for (
      let parent = d.parent;
      parent.type !== 'root';
      parent = parent.parent
    ) {
      ancestors.unshift(
        parent.type === 'rule'
          ? parent.selector
          : '@' + parent.name + ' ' + parent.params,
      )
    }
    const scope = ancestors.join(' ')
    actual[scope] ??= {}
    assert.ok(
      !Object.hasOwn(actual[scope], name),
      'Duplicate token: ' + scope + ' --' + name,
    )
    actual[scope][name] =
      d.value.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')') +
      (d.important ? ' !important' : '')
    if (d.parent.type === 'atrule' && d.parent.name === 'theme') {
      if (name.startsWith('color-')) {
        const alias = name.slice(6)
        for (const [prefix, family] of Object.entries({
          bg: /^(surface-|memory-|action-primary$)/,
          text: /^(text-|feedback-|execution-)/,
          border: /^border-control$/,
          outline: /^focus-ring$/,
        }))
          if (family.test(alias)) utilities.add(prefix + '-' + alias)
      }
      if (name.startsWith('spacing-')) utilities.add('gap-' + name.slice(8))
      if (name.startsWith('font-')) utilities.add(name)
    } else if (
      !/^(palette|space|radius|stroke|type-(size|weight|leading|tracking)|duration|icon-(size|stroke))(-|$)/.test(
        name,
      )
    )
      roles.add(name)
  })
  assert.deepEqual(
    actual,
    contract,
    'Token inventory differs from the approved design contract',
  )
  return { roles, utilities }
}

// Presentation props are intentionally styled through shared CSS roles. This
// also covers aliased icon imports, native SVG, and pre-HTML5 color attributes.
const presentation = new Set([
  'color',
  'fill',
  'stroke',
  'size',
  'strokewidth',
  'stroke-width',
  'absolutestrokewidth',
  'width',
  'height',
  'bgcolor',
])
function presentationAttribute(name) {
  return typeof name === 'string' && presentation.has(name.toLowerCase())
}
function memberName(node) {
  if (
    node?.type !== 'MemberExpression' &&
    node?.type !== 'OptionalMemberExpression'
  )
    return undefined
  return node.computed ? node.property.value : node.property.name
}

export function scan(path, source, policy) {
  const issues = []
  const record = (value, selector) => {
    if (
      !exceptions.some(
        (e) =>
          e.path === path &&
          e.value === value &&
          (!e.selector || e.selector === selector),
      )
    )
      issues.push(value)
  }
  function classes(text) {
    for (const word of text.trim().split(/\s+/).filter(Boolean)) {
      const utility = word.replace(
        /^(?:(?:sm|md|lg|xl|hover|focus-visible|disabled|dark|aria-pressed|aria-\[current\]):)+/,
        '',
      )
      if (
        !structuralClasses.has(utility) &&
        !componentClasses.has(utility) &&
        !policy.utilities.has(utility)
      )
        record(word)
    }
  }
  function declaration(prop, value, selector) {
    const key = prop + ': ' + value
    if (structuralDeclarations.has(key)) return
    const space = /^(layout-|inset-)/
    const ink =
      /^(text-(primary|secondary|on-action)$|execution-|feedback-|action-primary$|memory-box-mark-|instruction-row-(input|arithmetic|output)$)/
    const edge =
      /^(control-border-width|border-(control|divider)|action-primary|feedback-(error|success|warning)|execution-(executed|next)|memory-box-relief-width|focus-(width|ring))$/
    const types = {
      background: /^(surface-|box-[abcd]$|action-primary$)/,
      'background-color': /^(surface-|box-[abcd]$|action-primary$)/,
      color: ink,
      'accent-color': /^action-primary$/,
      fill: /^(surface-|counting-tray-piece$|action-primary$)/,
      stroke: /^(border-(control|divider)|text-primary)$/,
      gap: space,
      'row-gap': space,
      'column-gap': space,
      'border-radius': /^shape-/,
      'outline-offset': /^focus-offset$/,
      font: /^type-(interface|title|section|subheading|body|label|meta|code|box-value)$/,
      'font-family': /^family-/,
      'font-weight': /^type-emphasis-weight$/,
      'letter-spacing': /^type-title-tracking$/,
      width: /^(?:icon-control-size|icon-editor)$/,
      height: /^(?:icon-control-size|icon-editor)$/,
      'stroke-width': /^icon-control-stroke$/,
      'min-width': /^control-(?:editor-)?target-min$/,
      'min-height': /^control-(?:editor-)?target-min$/,
      transition: /^motion-feedback$/,
      outline: /^focus-(width|ring)$/,
    }
    const borderColor =
      /^(border-(control|divider)|action-primary|feedback-(error|success|warning)|execution-(executed|next)|focus-ring)$/
    const allowed =
      /^(padding|margin|scroll-margin)(-(block|inline)(-(start|end))?|-(top|bottom|left|right))?$/.test(
        prop,
      )
        ? space
        : /^border(-(block|inline)(-(start|end))?|-(top|right|bottom|left))?(-color|-width)?$/.test(
              prop,
            )
          ? {
              test: (role) =>
                (prop.endsWith('-color')
                  ? borderColor.test(role)
                  : prop.endsWith('-width')
                    ? /^(control-border-width|memory-box-relief-width|focus-width)$/.test(
                        role,
                      )
                    : edge.test(role)) ||
                (prop === 'border-inline-start' &&
                  role === 'instruction-row-executed-marker') ||
                (prop === 'border-inline-end' &&
                  role === 'instruction-row-next-marker'),
            }
          : types[prop]
    const atoms = value.split(/\s+/)
    const validRole = (atom) => {
      const role = /^var\(--([\w-]+)\)$/.exec(atom)?.[1]
      return policy.roles.has(role) && allowed?.test(role)
    }
    if (
      atoms.some(validRole) &&
      atoms.every(
        (x) =>
          ['solid', 'double', 'dashed', 'border-color'].includes(x) ||
          validRole(x),
      )
    )
      return
    record(key, selector)
  }
  function css(source) {
    const root = postcss.parse(source)
    root.walkDecls((d) => {
      if (path === tokensPath && d.prop.startsWith('--')) return
      if (
        path === 'src/design-system/styles/fonts.css' &&
        d.parent.name === 'font-face' &&
        [
          'font-family',
          'font-style',
          'font-display',
          'font-weight',
          'src',
          'unicode-range',
        ].includes(d.prop)
      )
        return
      const selector =
        !d.important && d.parent.type === 'rule'
          ? d.parent.selector.replace(/\s+/g, ' ').trim()
          : undefined
      declaration(d.prop, d.value, selector)
    })
    root.walkAtRules('apply', (r) => classes(r.params))
  }

  function js(source) {
    const tree = parseJs(source, {
      sourceType: 'unambiguous',
      plugins: ['typescript', 'jsx', 'importAttributes'],
    })
    const bindings = new Map()
    function walk(node, fn, parent) {
      if (!node || typeof node !== 'object') return
      if (node.type) fn(node, parent)
      for (const [key, value] of Object.entries(node))
        if (!['loc', 'extra', 'comments', 'tokens'].includes(key))
          walk(value, fn, node.type ? node : parent)
    }
    walk(tree, (node) => {
      if (node.type === 'VariableDeclaration')
        for (const d of node.declarations)
          if (d.id.type === 'Identifier')
            bindings.set(
              d.id.name,
              node.kind === 'const' && !bindings.has(d.id.name) ? d.init : null,
            )
    })
    const elementFactories = new Set(['createElement', 'cloneElement'])
    const domAliases = new Map()
    walk(tree, (node) => {
      if (node.type === 'ImportDeclaration' && node.source.value === 'react') {
        for (const spec of node.specifiers)
          if (elementFactories.has(spec.imported?.name))
            elementFactories.add(spec.local.name)
      }
      if (node.type === 'VariableDeclarator') {
        if (node.id.type === 'ObjectPattern') {
          for (const prop of node.id.properties) {
            if (
              ['classList', 'style'].includes(prop.key?.name) &&
              prop.value?.type === 'Identifier'
            )
              domAliases.set(prop.value.name, prop.key.name)
          }
        } else if (node.id.type === 'Identifier') {
          const channel = domChannel(node.init)
          if (channel) domAliases.set(node.id.name, channel)
        }
      }
      if (
        node.type === 'AssignmentExpression' &&
        node.left.type === 'Identifier'
      ) {
        const channel = domChannel(node.right)
        if (channel) domAliases.set(node.left.name, channel)
      }
    })
    function objectBinding(node) {
      if (
        node?.type === 'TSAsExpression' ||
        node?.type === 'TSSatisfiesExpression'
      )
        return objectBinding(node.expression)
      return node?.type === 'ObjectExpression'
    }
    // Ambiguous bindings are not static evidence. Object mutation also changes
    // the set of possible values even when the binding itself is const.
    walk(tree, (node) => {
      const invalidate = (pattern) =>
        walk(pattern, (part) => {
          if (part.type === 'Identifier') bindings.delete(part.name)
        })
      // Passing a whole map to another binding or function relinquishes
      // control of its entries. A direct static property read stays local.
      function escaped(value) {
        if (!value) return
        if (
          value.type === 'Identifier' &&
          objectBinding(bindings.get(value.name))
        )
          bindings.delete(value.name)
        if (
          ['TSAsExpression', 'TSSatisfiesExpression', 'SpreadElement'].includes(
            value.type,
          )
        )
          escaped(value.expression ?? value.argument)
        if (value.type === 'ConditionalExpression') {
          escaped(value.consequent)
          escaped(value.alternate)
        }
        if (value.type === 'LogicalExpression') {
          escaped(value.left)
          escaped(value.right)
        }
        if (value.type === 'ArrayExpression') value.elements.forEach(escaped)
        if (value.type === 'ObjectExpression')
          value.properties.forEach((p) => escaped(p.value ?? p.argument))
      }
      if (node.type === 'CallExpression' || node.type === 'NewExpression') {
        node.arguments.forEach(escaped)
        if (node.callee.type === 'MemberExpression') escaped(node.callee.object)
      }
      if (node.type === 'VariableDeclarator') escaped(node.init)
      if (node.type === 'AssignmentExpression') escaped(node.right)
      if (node.type === 'ReturnStatement') escaped(node.argument)
      for (const param of node.params ?? []) invalidate(param)
      if (node.type === 'CatchClause') invalidate(node.param)
      if (node.type === 'VariableDeclarator' && node.id.type !== 'Identifier')
        invalidate(node.id)
      if (node.type === 'AssignmentExpression') invalidate(node.left)
      if (
        node.type === 'UpdateExpression' ||
        (node.type === 'UnaryExpression' && node.operator === 'delete')
      )
        invalidate(node.argument)
      if (
        node.type === 'ImportSpecifier' ||
        node.type === 'ImportDefaultSpecifier' ||
        node.type === 'ImportNamespaceSpecifier'
      )
        invalidate(node.local)
    })
    function values(node, visit, seen = new Set()) {
      if (!node) {
        record('unresolved class/style input')
        return
      }
      if (
        [
          'TSAsExpression',
          'TSSatisfiesExpression',
          'JSXExpressionContainer',
        ].includes(node.type)
      )
        return values(node.expression, visit, seen)
      if (node.type === 'Identifier' && !seen.has(node.name))
        return values(
          bindings.get(node.name),
          visit,
          new Set([...seen, node.name]),
        )
      if (node.type === 'ConditionalExpression') {
        values(node.consequent, visit, seen)
        values(node.alternate, visit, seen)
        return
      }
      if (node.type === 'LogicalExpression' && node.operator === '&&')
        return values(node.right, visit, seen)
      if (node.type === 'MemberExpression') {
        return values(
          node.object,
          (map) => {
            if (map.type !== 'ObjectExpression')
              return record('unresolved class/style map')
            for (const item of map.properties) {
              if (item.type !== 'ObjectProperty' || item.computed)
                record('unresolved class/style map')
              else values(item.value, visit, seen)
            }
          },
          seen,
        )
      }
      visit(node)
    }
    function domChannel(node) {
      const name = memberName(node) ?? node?.name
      if (name === 'style' || name === 'classList') return name
      if (node?.type === 'Identifier') return domAliases.get(name)
    }
    function inspectProps(node) {
      values(node, (v) => {
        if (v.type === 'NullLiteral') return
        if (
          v.type !== 'ObjectExpression' ||
          v.properties.some((p) => p.type !== 'ObjectProperty' || p.computed)
        ) {
          record('unresolved element props')
          return
        }
        for (const prop of v.properties) {
          const name = prop.key.name ?? prop.key.value
          if (presentationAttribute(name)) attribute(name, prop.value)
        }
      })
    }
    function attribute(name, node) {
      if (presentationAttribute(name))
        return record('presentation attribute: ' + name)
      if (name === 'class' || name === 'className')
        return values(node, (n) => {
          if (n.type === 'StringLiteral') classes(n.value)
          else if (n.type === 'TemplateLiteral' && !n.expressions.length)
            classes(n.quasis[0].value.cooked)
          else record('unresolved class input')
        })
      if (name === 'style')
        return values(node, (n) => {
          if (n.type === 'StringLiteral') return css('a{' + n.value + '}')
          if (n.type !== 'ObjectExpression')
            return record('unresolved style input')
          for (const item of n.properties) {
            if (item.type !== 'ObjectProperty' || item.computed) {
              record('unresolved style property')
              continue
            }
            const prop = (item.key.name ?? item.key.value).replace(
              /[A-Z]/g,
              (c) => '-' + c.toLowerCase(),
            )
            values(item.value, (v) =>
              ['StringLiteral', 'NumericLiteral'].includes(v.type)
                ? declaration(prop, String(v.value))
                : record('unresolved style value'),
            )
          }
        })
    }
    walk(tree, (n, parent) => {
      if (n.type === 'AssignmentExpression') {
        const target = memberName(n.left)
        if (
          ['className', 'style', 'cssText'].includes(target) ||
          domChannel(n.left.object)
        )
          record('imperative style/class assignment')
      }
      if (n.type === 'CallExpression' || n.type === 'OptionalCallExpression') {
        const method = memberName(n.callee)
        const channel = domChannel(n.callee.object)
        if (elementFactories.has(method ?? n.callee.name) && n.arguments[1])
          inspectProps(n.arguments[1])
        const attr = n.arguments[0]?.value
        if (
          (method === 'assign' &&
            n.callee.object?.name === 'Object' &&
            domChannel(n.arguments[0])) ||
          (channel === 'classList' &&
            ![
              'contains',
              'item',
              'entries',
              'keys',
              'values',
              'forEach',
              'supports',
              'toString',
            ].includes(method)) ||
          (channel === 'style' &&
            ['setProperty', 'removeProperty'].includes(method)) ||
          (method === 'setAttribute' &&
            (typeof attr !== 'string' ||
              ['class', 'style'].includes(attr.toLowerCase()) ||
              presentationAttribute(attr)))
        ) {
          record('imperative style/class call')
        }
      }
      if (n.type === 'JSXElement' && n.openingElement.name.name === 'style') {
        for (const child of n.children) {
          if (child.type === 'JSXText') css(child.value)
          else
            values(child, (v) => {
              if (v.type === 'StringLiteral') css(v.value)
              else if (v.type === 'TemplateLiteral' && !v.expressions.length)
                css(v.quasis[0].value.cooked)
              else record('unresolved style element')
            })
        }
      }
      if (n.type === 'JSXAttribute') attribute(n.name.name, n.value)
      if (n.type === 'JSXSpreadAttribute') inspectProps(n.argument)
      if (
        n.type === 'ObjectProperty' &&
        parent?.type === 'ObjectExpression' &&
        !n.computed &&
        !presentationAttribute(n.key.name ?? n.key.value)
      )
        attribute(n.key.name ?? n.key.value, n.value)
    })
  }
  if (path.endsWith('.css')) css(source)
  else if (path.endsWith('.html')) {
    function visit(n) {
      const attrs = Object.fromEntries(
        (n.attrs ?? []).map((a) => [a.name, a.value]),
      )
      for (const name of Object.keys(attrs))
        if (presentationAttribute(name))
          record('presentation attribute: ' + name)
      if (attrs.class) classes(attrs.class)
      if (attrs.style) css('a{' + attrs.style + '}')
      if (attrs.name === 'theme-color')
        record('theme-color [' + (attrs.media ?? '') + ']: ' + attrs.content)
      if (n.tagName === 'style') css(n.childNodes.map((c) => c.value).join(''))
      if (n.tagName === 'script' && !attrs.src)
        js(n.childNodes.map((c) => c.value).join(''))
      n.childNodes?.forEach(visit)
      if (n.content) visit(n.content)
    }
    visit(parseHtml(source))
  } else if (path.endsWith('.mdx')) {
    // Inspect authored MDX nodes before the compiler adds its own JSX spreads.
    const fragments = []
    function visit(node) {
      if (node.name === 'style') {
        fragments.push(
          'void ' +
            source.slice(node.position.start.offset, node.position.end.offset),
        )
        return
      }
      if (node.type === 'mdxjsEsm') fragments.push(node.value)
      if (
        node.type === 'mdxFlowExpression' ||
        node.type === 'mdxTextExpression'
      )
        fragments.push('void (' + node.value + ')')
      if (node.attributes?.length) {
        const attrs = node.attributes.map((a) =>
          source.slice(a.position.start.offset, a.position.end.offset),
        )
        fragments.push('void <div ' + attrs.join(' ') + ' />')
      }
      node.children?.forEach(visit)
    }
    visit(createProcessor().parse(source))
    js(fragments.join('\n;\n'))
  } else js(source)
  return issues
}
