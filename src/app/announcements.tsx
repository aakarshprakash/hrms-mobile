import { useEffect, useRef } from 'react'
import { Alert, FlatList, RefreshControl, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { announcements, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import type { Announcement } from '@/api/types'
import { Badge, Banner, Button, Card, Empty, Row, Text, ListSkeleton } from '@/components/ui'
import { colors, font, space } from '@/theme'
import { relative } from '@/lib/format'

const plain = (html: string) => html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&')
  .replace(/\n{3,}/g, '\n\n').trim()

function Item({ a, onAck, acking }: { a: Announcement; onAck: (a: Announcement) => void; acking: boolean }) {
  return (
    <Card style={{ gap: space.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={6} style={{ flex: 1 }}>
          {!a.read_at && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand }} />}
          <Text variant="subheading" style={{ flex: 1 }}>{a.title}</Text>
        </Row>
        {a.pinned && <Badge label="Pinned" tone="brand" icon="pin" />}
      </Row>
      <Text variant="body" style={{ color: colors.textSecondary, lineHeight: 22 }}>{plain(a.body)}</Text>
      <Text variant="muted" style={{ fontSize: font.xs }}>{a.published_at ? relative(a.published_at) : ''}{a.author ? ` · ${a.author}` : ''}{a.category ? ` · ${a.category}` : ''}</Text>
      {a.requires_ack && (a.acknowledged_at
        ? <Badge label="Acknowledged" tone="success" icon="checkmark-circle" />
        : <Button title="I have read this" size="sm" icon="checkmark" loading={acking} onPress={() => onAck(a)} />)}
    </Card>
  )
}

export default function AnnouncementsScreen() {
  const qc = useQueryClient()
  const { data, isLoading, error, refetch, isRefetching } = useQuery({ queryKey: queryKeys.announcements, queryFn: announcements.feed })
  const ack = useMutation({
    mutationFn: (a: Announcement) => announcements.acknowledge(a.id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: queryKeys.announcements }) },
    onError: (e) => Alert.alert('Could not save', errorMessage(e)),
  })

  // Seen = read; mark the unread ones once the list is shown. Each one is tried once per visit,
  // so a failing call can't refetch → retry in a loop.
  const tried = useRef(new Set<number>())
  useEffect(() => {
    const unread = (data?.data ?? []).filter((a) => !a.read_at && !tried.current.has(a.id))
    if (!unread.length) return
    unread.forEach((a) => tried.current.add(a.id))
    void Promise.all(unread.map((a) => announcements.read(a.id).catch(() => null)))
      .then(() => qc.invalidateQueries({ queryKey: queryKeys.announcements }))
  }, [data, qc])

  return (
    <FlatList
      style={{ backgroundColor: colors.canvas }}
      data={data?.data ?? []}
      keyExtractor={(a) => String(a.id)}
      renderItem={({ item }) => <Item a={item} onAck={(a) => ack.mutate(a)} acking={ack.isPending && ack.variables?.id === item.id} />}
      ListHeaderComponent={error ? <View style={{ marginBottom: space.md }}><Banner text={errorMessage(error)} /></View> : undefined}
      ListEmptyComponent={isLoading ? <ListSkeleton /> : <Card><Empty icon="megaphone-outline" title="No announcements" text="Company news and notices show up here." /></Card>}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
      contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} colors={[colors.brand]} />}
    />
  )
}
