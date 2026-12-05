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
  postcss.parse(tokens).walkDecls((d) => {
    if (!d.prop.startsWith('--')) return
    const name = d.prop.slice(2)
    if (d.parent.type === 'atrule' && d.parent.name === 'theme') {
      if (name.startsWith('color-'))
        for (const prefix of ['bg', 'text', 'border', 'outline'])
          utilities.add(prefix + '-' + name.slice(6))
      if (name.startsWith('spacing-')) utilities.add('gap-' + name.slice(8))
      if (name.startsWith('font-')) utilities.add(name)
    } else if (
      !/^(palette|space|radius|stroke|type-(size|weight|leading)|duration|icon-(size|stroke))(-|$)/.test(
        name,
      )
    )
      roles.add(name)
  })
  return { roles, utilities }
}

export function scan(path, source, policy) {
  const issues = []
  const record = (value) => {
    if (!exceptions.some((e) => e.path === path && e.value === value))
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
  function declaration(prop, value) {
    const key = prop + ': ' + value
    if (structuralDeclarations.has(key)) return
    const types = {
      background: /^(surface-|box-|action-primary$)/,
      color: /^(text-|execution-|feedback-)/,
      gap: /^layout-/,
      'border-radius': /^shape-/,
      'outline-offset': /^focus-offset$/,
      font: /^type-/,
      'font-family': /^family-/,
      width: /^icon-control-size$/,
      height: /^icon-control-size$/,
      'stroke-width': /^icon-control-stroke$/,
      'min-width': /^control-target-min$/,
      'min-height': /^control-target-min$/,
      transition: /^motion-feedback$/,
      outline: /^focus-(width|ring)$/,
      border: /^(control-border-width|border-control)$/,
      'border-inline-start':
        /^(instruction-row-.*-marker|focus-width|action-primary|border-control|focus-ring)$/,
    }
    const atoms = value.split(/\s+/)
    const validRole = (atom) => {
      const role = /^var\(--([\w-]+)\)$/.exec(atom)?.[1]
      return policy.roles.has(role) && types[prop]?.test(role)
    }
    if (
      atoms.some(validRole) &&
      atoms.every(
        (x) => ['solid', 'double', 'border-color'].includes(x) || validRole(x),
      )
    )
      return
    record(key)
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
      declaration(d.prop, d.value)
    })
    root.walkAtRules('apply', (r) => classes(r.params))
  }

  function js(source) {
    const tree = parseJs(source, {
      sourceType: 'unambiguous',
      plugins: ['typescript', 'jsx', 'importAttributes'],
    })
    const bindings = new Map()
    function walk(node, fn) {
      if (!node || typeof node !== 'object') return
      if (node.type) fn(node)
      for (const [key, value] of Object.entries(node))
        if (!['loc', 'extra', 'comments', 'tokens'].includes(key))
          walk(value, fn)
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
    function attribute(name, node) {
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
    walk(tree, (n) => {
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
      if (n.type === 'JSXSpreadAttribute')
        values(n.argument, (v) => {
          if (
            v.type !== 'ObjectExpression' ||
            v.properties.some((p) => p.type !== 'ObjectProperty' || p.computed)
          )
            record('unresolved JSX spread')
        })
      if (n.type === 'ObjectProperty' && !n.computed)
        attribute(n.key.name ?? n.key.value, n.value)
    })
  }
  if (path.endsWith('.css')) css(source)
  else if (path.endsWith('.html')) {
    function visit(n) {
      const attrs = Object.fromEntries(
        (n.attrs ?? []).map((a) => [a.name, a.value]),
      )
      if (attrs.class) classes(attrs.class)
      if (attrs.style) css('a{' + attrs.style + '}')
      if (attrs.name === 'theme-color') record('theme-color: ' + attrs.content)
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
