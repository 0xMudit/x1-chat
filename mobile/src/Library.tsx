import React, { useState } from 'react'
import { View, Text, Pressable, Switch, Alert } from 'react-native'
import { Check, Download, Eye, HardDrive } from 'lucide-react-native'
import { Action, Hint, s, useColors } from './ui'
import {
  expoPreview,
  previewLimit,
  models,
  missing,
  modelSize,
  size,
  reason,
  memory,
  removable,
  type Model,
} from './models'
export function Library({
  active,
  select,
  busy,
}: {
  active: string
  select: (m: Model) => void
  busy: boolean
}) {
  const c = useColors()
  const [filter, set] = useState('All')
  const [fits, limit] = useState(true)
  const [, refresh] = useState(0)
  const options = ['All', 'Text only', 'Images', 'Video frames', 'Downloaded']
  const subset = models.filter(
    (m) =>
      (!fits || !reason(m) || m.id === active) &&
      (filter === 'All' ||
        (filter === 'Downloaded'
          ? !missing(m)
          : filter === 'Text only'
            ? m.files.length === 1
            : m.files.length > 1)),
  )
  return (
    <>
      <View style={s.spread}>
        <View style={s.row}>
          <HardDrive size={18} color={c.muted} />
          <Hint>{memory ? memory + ' GB RAM' : 'Memory unknown'}</Hint>
        </View>
        <View style={s.row}>
          <Hint>Fits this phone</Hint>
          <Switch accessibilityLabel="Fits this phone" value={fits} onValueChange={limit} />
        </View>
      </View>
      <View style={[s.row, { flexWrap: 'wrap', gap: 6 }]}>
        {options.map((o) => (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: o === filter }}
            onPress={() => set(o)}
            style={{ borderRadius: 22, padding: 12, backgroundColor: filter === o ? c.fg : c.surface }}
          >
            <Text style={{ color: filter === o ? c.bg : c.fg, fontWeight: '600' }}>{o}</Text>
          </Pressable>
        ))}
      </View>
      <Hint>
        {expoPreview
          ? previewLimit
          : 'Models run on this phone. Video uses up to four still frames without sound. Available memory may vary.'}
      </Hint>
      {!subset.length && <Hint>No matches. Try another filter.</Hint>}
      {subset
        .sort((a, b) => Number(b.id === active) - Number(a.id === active) || modelSize(a) - modelSize(b))
        .map((m) => {
          const bytes = missing(m),
            warning = reason(m)
          const selected = active === m.id && (expoPreview || bytes === 0)
          const needsDownload = !expoPreview && bytes > 0
          return (
            <View
              key={m.id}
              style={[s.card, { backgroundColor: c.panel, borderColor: selected ? c.brand : c.stroke }]}
            >
              <View style={s.spread}>
                <Text style={[s.label, { color: c.fg, flex: 1 }]}>{m.label}</Text>
                {m.files.length > 1 && <Eye size={18} color={c.brand} />}
              </View>
              <Text style={[s.small, { color: c.fg }]}>{m.bestFor.replace(/\bPCs\b/g, 'devices')}</Text>
              <Hint>
                {m.repo.split('/')[0]} · {size(modelSize(m))} · {m.ram} GB RAM ·{' '}
                {m.files.length > 1 ? 'Vision' : 'Text'}
              </Hint>
              {!!warning && <Text style={{ color: c.brand }}>{warning}</Text>}
              {removable(m, active).length > 0 && (
                <Action
                  name={m.baseId ? 'Remove vision add-on' : 'Remove download'}
                  quiet
                  disabled={busy}
                  run={() =>
                    Alert.alert(
                      'Remove ' + m.label + '?',
                      m.baseId
                        ? 'The text model will stay.'
                        : 'A matching vision add-on will also be removed. Chats will stay.',
                      [
                        { text: 'Cancel' },
                        {
                          text: 'Remove',
                          style: 'destructive',
                          onPress: () => {
                            try {
                              for (const file of removable(m, active)) file.delete()
                              refresh((n) => n + 1)
                            } catch {
                              Alert.alert('Could not remove the model. Please try again.')
                            }
                          },
                        },
                      ],
                    )
                  }
                />
              )}
              <Action
                name={
                  selected
                    ? expoPreview
                      ? 'Selected'
                      : 'Active'
                    : needsDownload
                      ? 'Download ' + size(bytes)
                      : 'Use this model'
                }
                icon={needsDownload ? Download : Check}
                disabled={selected || busy || (!expoPreview && !!warning)}
                run={() =>
                  needsDownload
                    ? Alert.alert(
                        'Download ' + m.label + '?',
                        size(bytes) + ' from Hugging Face. Wi-Fi is recommended.',
                        [{ text: 'Cancel' }, { text: 'Download', onPress: () => select(m) }],
                      )
                    : select(m)
                }
              />
            </View>
          )
        })}
    </>
  )
}
