// app/escrow/[id]/index.tsx
// Deal detail — mirrors user/escrow-detail.php
// Features: progress timeline, fee summary, chat, actions, parties.

import React, { useEffect, useState, useContext, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AuthContext } from '../../../lib/AuthContext';
import { useTheme, palette } from '../../../lib/theme';
import { EscrowService, type Deal as DealType, type ChatMessage, type FeeSummary } from '../../../lib/EscrowService';
import { ScreenBackground } from '../../../lib/components/ScreenBackground';
import { AppHeader } from '../../../lib/components/AppHeader';
import { GlassCard } from '../../../lib/components/GlassCard';
import { LinearGradient } from 'expo-linear-gradient';
import { CheckCircle2, Clock, XCircle, AlertTriangle, Send } from 'lucide-react-native';


type Status = 'created' | 'funded' | 'in_progress' | 'delivered' | 'disputed' | 'completed' | 'refunded';

const STATUS_LABELS: Record<string, string> = {
  created: 'Created',
  in_progress: 'In Progress',
  funded: 'Funded',
  delivered: 'Delivered',
  disputed: 'Disputed',
  completed: 'Completed',
  refunded: 'Refunded',
};

const STATUS_COLOR: Record<string, string> = {
  created: '#64748b',
  in_progress: '#2563eb',
  funded: '#059669',
  delivered: '#0891b2',
  disputed: '#dc2626',
  completed: '#7c3aed',
  refunded: '#f59e0b',
};

const naira = (n: number) =>
  '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function timeAgo(iso: string): string {
  const then = new Date(iso.replace(' ', 'T')).getTime();
  if (Number.isNaN(then)) return iso;
  const diff = Math.max(0, Date.now() - then);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(then).toLocaleDateString();
}

function FeeSummaryCard({ fs, theme }: { fs: FeeSummary; theme: ReturnType<typeof import('../../../lib/theme').useTheme> }) {
  const borderColor = theme.isDark ? '#334155' : '#e2e8f0';
  return (
    <GlassCard style={styles.detailCard}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>Fee Summary</Text>
      {[
        ['Fee option', fs.option.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())],
        ['Deal amount', naira(fs.deal_amount)],
        [`Platform fee (${fs.platform_fee_percent}%)`, naira(fs.platform_fee_amount)],
        ['Total paid by buyer', naira(fs.total_paid_by_buyer)],
        ['Who bears the fee', fs.who_pays_fee.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())],
        ['Buyer fee share', naira(fs.buyer_fee_share)],
        ['Seller fee share', naira(fs.seller_fee_share)],
      ].map(([label, value]) => (
        <View key={label} style={styles.feeRow}>
          <Text style={[styles.feeLabel, { color: theme.muted }]}>{label}</Text>
          <Text style={[styles.feeValue, { color: theme.text }]}>{value}</Text>
        </View>
      ))}
      <View style={[styles.feeRow, styles.feeTotal, { borderTopColor: borderColor }]}>
        <Text style={[styles.feeTotalLabel, { color: theme.text }]}>Seller receives</Text>
        <Text style={[styles.feeTotalValue, { color: theme.success }]}>{naira(fs.effective_seller_payout)}</Text>
      </View>
    </GlassCard>
  );
}

export default function DealDetailScreen() {
  const theme = useTheme();
  const { token } = useContext(AuthContext);
  const { id } = useLocalSearchParams<{ id: string }>();
  const dealId = Number(id);

  const [deal, setDeal] = useState<DealType | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Chat
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);

  // Delivery form
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [showDeliveryForm, setShowDeliveryForm] = useState(false);

  const fetchDeal = useCallback(async () => {
    if (!dealId) return;
    setLoading(true);
    try {
      const d = await EscrowService.getDeal(dealId, true);
      setDeal(d);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dealId]);

  const fetchChat = useCallback(async () => {
    if (!dealId) return;
    try {
      const msgs = await EscrowService.listChat(dealId);
      setMessages(msgs);
    } catch {
      // Silent
    }
  }, [dealId]);

  useEffect(() => {
    if (!token) { router.replace('/login'); return; }
    fetchDeal();
    fetchChat();
  }, [token, fetchDeal, fetchChat]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchDeal();
    fetchChat();
  }, [fetchDeal, fetchChat]);

  // ----- Actions -----
  const handleFundFromWallet = useCallback(async () => {
    if (!deal) return;
    Alert.alert(
      'Fund from wallet',
      `Lock ${naira(deal.total_amount)} from your wallet balance into escrow?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Fund',
          onPress: async () => {
            try {
              await EscrowService.fundDeal(dealId, undefined, true);
              await fetchDeal();
              Alert.alert('Funded', 'Deal funded from wallet. Money is now locked in escrow.');
            } catch (e: unknown) {
              Alert.alert('Funding failed', e instanceof Error ? e.message : 'Please try again');
            }
          },
        },
      ],
    );
  }, [deal, dealId, fetchDeal]);

  const handleDeliver = useCallback(async () => {
    if (!deliveryNotes.trim()) {
      Alert.alert('Notes required', 'Enter delivery notes for the buyer.');
      return;
    }
    try {
      await EscrowService.deliver(dealId, deliveryNotes.trim());
      setDeliveryNotes('');
      setShowDeliveryForm(false);
      await fetchDeal();
    } catch (e: unknown) {
      Alert.alert('Delivery failed', e instanceof Error ? e.message : 'Please try again');
    }
  }, [dealId, deliveryNotes, fetchDeal]);

  const handleRelease = useCallback(async () => {
    Alert.alert('Release funds', 'Do you want to release the escrowed funds to the seller?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Release',
        onPress: async () => {
          try {
            await EscrowService.release(dealId);
            await fetchDeal();
            Alert.alert('Funds released', 'The seller has been paid from escrow.');
          } catch (e: unknown) {
            Alert.alert('Release failed', e instanceof Error ? e.message : 'Please try again');
          }
        },
      },
    ]);
  }, [dealId, fetchDeal]);

  const handleDispute = useCallback(async () => {
    Alert.prompt(
      'Raise a dispute',
      'Describe what went wrong (min 10 chars):',
      (text) => {
        if (!text || text.trim().length < 10) {
          Alert.alert('Dispute failed', 'Please describe the issue in more detail.');
          return;
        }
        EscrowService.dispute(dealId, text.trim())
          .then(() => fetchDeal())
          .catch((e: unknown) => Alert.alert('Dispute failed', e instanceof Error ? e.message : 'Please try again'));
      },
    );
  }, [dealId, fetchDeal]);

  const handleSendChat = useCallback(async () => {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatSending(true);
    try {
      await EscrowService.sendChat(dealId, msg);
      setChatInput('');
      await fetchChat();
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not send message');
    } finally {
      setChatSending(false);
    }
  }, [dealId, chatInput, fetchChat]);

  if (!token) {
    return (
      <ScreenBackground>
        <AppHeader title="Deal Detail" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </ScreenBackground>
    );
  }

  const borderColor = theme.isDark ? '#334155' : '#e2e8f0';
  const status = deal?.status as Status | undefined;
  const canFund = deal?.is_buyer && status === 'created';
  const canDeliver = deal?.is_seller && ['funded', 'in_progress'].includes(status ?? '');
  const canRelease = deal?.is_buyer && ['funded', 'in_progress', 'delivered'].includes(status ?? '');
  const canDispute = (deal?.is_buyer || deal?.is_seller) && ['funded', 'in_progress', 'delivered'].includes(status ?? '');

  return (
    <ScreenBackground>
      <AppHeader title={deal ? `Deal #${deal.deal_code}` : 'Deal Detail'} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
        >
          {loading && !deal ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          ) : deal ? (
            <>
              {/* Banner */}
              <View style={[styles.banner, { backgroundColor: STATUS_COLOR[status ?? ''] || '#64748b' }]}>
                <Text style={styles.bannerCode}>{deal.deal_code}</Text>
                <Text style={styles.bannerTitle}>{deal.title}</Text>
                <Text style={styles.bannerStatus}>{STATUS_LABELS[status ?? ''] || status}</Text>
              </View>

              {/* Details card */}
              <GlassCard style={styles.detailCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Details</Text>
              {deal.description ? (
                <Text style={[styles.desc, { color: theme.muted }]}>{deal.description}</Text>
              ) : null}

              <View style={[styles.divider, { backgroundColor: borderColor }]} />

              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: theme.muted }]}>Escrow Amount</Text>
                <Text style={[styles.infoValue, { color: theme.primary }]}>{naira(deal.amount)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: theme.muted }]}>Platform Fee ({deal.platform_fee_percent}%)</Text>
                <Text style={[styles.infoValue, { color: theme.muted }]}>{naira(deal.platform_fee_amount)}</Text>
              </View>
              <View style={[styles.infoRow, { marginTop: 6 }]}>
                <Text style={[styles.infoLabel, { color: theme.text, fontWeight: '700' }]}>Total Locked</Text>
                <Text style={[styles.infoValue, { color: theme.text, fontWeight: '700' }]}>{naira(deal.total_amount)}</Text>
              </View>

              <View style={[styles.divider, { backgroundColor: borderColor }]} />

              {/* Parties */}
              <View style={styles.parties}>
                <View style={[styles.party, { backgroundColor: theme.surface }]}>
                  <Text style={[styles.roleLabel, { color: theme.muted }]}>Buyer</Text>
                  <Text style={[styles.partyName, { color: theme.text }]}>{deal.buyer.full_name}</Text>
                  {deal.buyer.trust_badge && <Text style={{ color: theme.success, fontSize: 11, fontWeight: '600', marginTop: 4 }}>✓ Trust Badge</Text>}
                  <Text style={[styles.partyMail, { color: theme.muted }]}>{deal.buyer.email || deal.buyer.phone || '—'}</Text>
                </View>
                <View style={[styles.party, { backgroundColor: theme.surface }]}>
                  <Text style={[styles.roleLabel, { color: theme.muted }]}>Seller</Text>
                  <Text style={[styles.partyName, { color: theme.text }]}>{deal.seller.full_name}</Text>
                  {deal.seller.trust_badge && <Text style={{ color: theme.success, fontSize: 11, fontWeight: '600', marginTop: 4 }}>✓ Trust Badge</Text>}
                  <Text style={[styles.partyMail, { color: theme.muted }]}>{deal.seller.email || deal.seller.phone || '—'}</Text>
                </View>
              </View>

              {/* Dispute */}
              {deal.dispute ? (
                <>
                  <View style={[styles.divider, { backgroundColor: borderColor }]} />
                  <View style={[styles.disputeBox, { backgroundColor: theme.isDark ? '#7f1d1d' : '#fef2f2' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <AlertTriangle size={18} color={theme.danger} strokeWidth={1.8} style={{ marginRight: 6 }} />
                      <Text style={[styles.disputeTitle, { color: theme.danger }]}>Dispute Active</Text>
                    </View>
                    <Text style={{ color: theme.isDark ? '#fecaca' : '#991b1b', fontSize: 14 }}>{deal.dispute.reason}</Text>
                  </View>
                </>
              ) : null}

              {/* Deliveries */}
              {deal.deliveries.length > 0 && (
                <>
                  <View style={[styles.divider, { backgroundColor: borderColor }]} />
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>Deliveries</Text>
                  {deal.deliveries.map((d) => (
                    <View key={d.id} style={[styles.deliveryRow, { backgroundColor: theme.surface }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.text, fontSize: 14 }}>{d.notes}</Text>
                        <Text style={{ color: theme.muted, fontSize: 12, marginTop: 4 }}>{timeAgo(d.delivered_at)}</Text>
                      </View>
                      <CheckCircle2 size={16} color={theme.success} strokeWidth={1.8} style={{ marginTop: 4, marginLeft: 8 }} />
                    </View>
                  ))}
                </>
              )}

              {/* Contract Terms */}
              {(() => {
                const terms = deal.contract_terms;
                if (!terms) return null;
                const termArr = Array.isArray(terms) ? terms : typeof terms === 'string' ? JSON.parse(terms) : [];
                if (!Array.isArray(termArr) || termArr.length === 0) return null;
                return (
                  <>
                    <View style={[styles.divider, { backgroundColor: borderColor }]} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>Contract Terms</Text>
                    {termArr.map((t: string, i: number) => (
                      <Text key={i} style={{ color: theme.muted, fontSize: 13, marginBottom: 4 }}>• {t}</Text>
                    ))}
                  </>
                );
              })()}

              {/* Timeline */}
              <View style={[styles.divider, { backgroundColor: borderColor }]} />
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Timeline</Text>
              {[
                ['Created', deal.created_at, true],
                ['Funded', deal.funded_at, !!deal.funded_at],
                ['Delivered', deal.delivered_at, !!deal.delivered_at],
                ['Completed', deal.completed_at, !!deal.completed_at],
              ]
                .filter(([, v]) => v)
                .map(([label, iso, isDone]) => (
                  <View key={label as string} style={styles.timelineRow}>
                    <View style={styles.timelineIconWrap}>
                      {status === 'disputed' ? (
                        <XCircle size={18} color={theme.danger} strokeWidth={1.8} />
                      ) : isDone ? (
                        <CheckCircle2 size={18} color={theme.success} strokeWidth={1.8} />
                      ) : (
                        <Clock size={18} color={theme.muted} strokeWidth={1.8} />
                      )}
                    </View>
                    <View style={[styles.timelineLine, { backgroundColor: borderColor }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.timelineLabel, { color: theme.muted }]}>{label as string}</Text>
                      <Text style={{ color: theme.text, fontSize: 12, marginTop: 2 }}>{new Date(iso as string).toLocaleString()}</Text>
                    </View>
                  </View>
                ))}
            </GlassCard>

            {/* Fee Summary */}
            {deal.fee_summary && <FeeSummaryCard fs={deal.fee_summary} theme={theme} />}

            {/* Actions */}
            <GlassCard style={styles.detailCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Actions</Text>
              <View style={styles.actionCol}>
                {canFund && (
                  <>
                    <LinearGradient
                      colors={theme.isDark ? palette.successGradientDark : palette.successGradientLight}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.gradientActionBtn}
                    >
                      <TouchableOpacity style={styles.actionBtnInner} onPress={handleFundFromWallet}>
                        <Text style={styles.actionBtnText}>Pay from Wallet — {naira(deal.total_amount)}</Text>
                      </TouchableOpacity>
                    </LinearGradient>

                    <LinearGradient
                      colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[styles.gradientActionBtn, { marginTop: 8 }]}
                    >
                      <TouchableOpacity
                        style={styles.actionBtnInner}
                        onPress={() => router.push(`/escrow/pay/${dealId}`)}
                      >
                        <Text style={styles.actionBtnText}>Fund with Card</Text>
                      </TouchableOpacity>
                    </LinearGradient>

                    {deal.fee_summary && (
                      <Text style={[styles.fundHint, { color: theme.muted }]}>
                        Fee option: {deal.fee_summary.option.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}. You are funding {naira(deal.fee_summary.total_paid_by_buyer)} (amount + fee).
                      </Text>
                    )}
                  </>
                )}

                {canDeliver && !showDeliveryForm && (
                  <LinearGradient
                    colors={theme.isDark ? palette.successGradientDark : palette.successGradientLight}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.gradientActionBtn}
                  >
                    <TouchableOpacity
                      style={styles.actionBtnInner}
                      onPress={() => setShowDeliveryForm(true)}
                    >
                      <Text style={styles.actionBtnText}>Submit Delivery</Text>
                    </TouchableOpacity>
                  </LinearGradient>
                )}

                {showDeliveryForm && (
                  <View style={[styles.deliveryForm, { borderColor }]}>
                    <TextInput
                      style={[styles.deliveryInput, { borderColor, backgroundColor: theme.surface, color: theme.text }]}
                      placeholder="Describe what you delivered..."
                      placeholderTextColor={theme.muted}
                      multiline
                      numberOfLines={3}
                      value={deliveryNotes}
                      onChangeText={setDeliveryNotes}
                    />
                    <View style={styles.deliveryActions}>
                      <TouchableOpacity
                        style={[styles.deliveryCancel, { borderColor, borderWidth: 1 }]}
                        onPress={() => { setShowDeliveryForm(false); setDeliveryNotes(''); }}
                      >
                        <Text style={{ color: theme.text, fontWeight: '600' }}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.deliverySubmit, { backgroundColor: theme.success }]}
                        onPress={handleDeliver}
                      >
                        <Text style={styles.actionBtnText}>Submit</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {canRelease && (
                  <LinearGradient
                    colors={theme.isDark ? palette.successGradientDark : palette.successGradientLight}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.gradientActionBtn, { marginTop: 8 }]}
                  >
                    <TouchableOpacity style={styles.actionBtnInner} onPress={handleRelease}>
                      <Text style={styles.actionBtnText}>Approve & Release Funds</Text>
                    </TouchableOpacity>
                  </LinearGradient>
                )}

                {canDispute && (
                  <LinearGradient
                    colors={theme.isDark ? palette.dangerGradientDark : palette.dangerGradientLight}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.gradientActionBtn, { marginTop: 8 }]}
                  >
                    <TouchableOpacity style={styles.actionBtnInner} onPress={handleDispute}>
                      <Text style={styles.actionBtnText}>Raise Dispute</Text>
                    </TouchableOpacity>
                  </LinearGradient>
                )}

                {status === 'completed' && (
                  <View style={[styles.completedBadge, { backgroundColor: theme.isDark ? '#064e3b' : '#ecfdf5' }]}>
                    <Text style={{ color: theme.success, fontWeight: '700', fontSize: 14 }}>✓ Deal completed. Funds released to seller.</Text>
                  </View>
                )}

                {status === 'created' && deal.is_seller && (
                  <View style={[styles.completedBadge, { backgroundColor: theme.surface }]}>
                    <Text style={{ color: theme.muted, fontSize: 13 }}>Waiting for the buyer to fund this deal.</Text>
                  </View>
                )}
              </View>
            </GlassCard>

            {/* Chat */}
            <GlassCard style={styles.detailCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Deal Chat</Text>
              <ScrollView style={styles.chatScroll} nestedScrollEnabled>
                {messages.length === 0 ? (
                  <Text style={{ color: theme.muted, fontSize: 13 }}>No messages yet. Say hello and agree on the details.</Text>
                ) : (
                  messages.map((m) => {
                    const mine = m.is_me || m.sender_id === 0;
                    const isAdmin = m.is_admin;
                    return (
                      <View
                        key={m.id}
                        style={[
                          styles.chatBubble,
                          isAdmin
                            ? { backgroundColor: '#1e3a8a', borderColor: '#3b82f6' }
                            : mine
                              ? { backgroundColor: theme.primary, alignSelf: 'flex-end' }
                              : { backgroundColor: theme.surface, borderColor },
                        ]}
                      >
                        {!mine && !isAdmin && (
                          <Text style={[styles.chatSender, { color: theme.muted }]}>
                            {m.sender_name || 'User'}
                            {m.sender_trust_badge ? ' ✓' : ''}
                          </Text>
                        )}
                        {isAdmin && (
                          <Text style={[styles.chatSender, { color: '#93c5fd' }]}>🛡️ Platform Admin</Text>
                        )}
                        <Text style={{ color: mine ? '#fff' : theme.text, fontSize: 14 }}>{m.message}</Text>
                        <Text style={[styles.chatTime, { color: mine ? 'rgba(255,255,255,0.6)' : theme.muted }]}>
                          {timeAgo(m.created_at)}
                        </Text>
                      </View>
                    );
                  })
                )}
              </ScrollView>
              <View style={[styles.chatBar, { borderTopColor: borderColor }]}>
                <TextInput
                  style={[styles.chatInput, { borderColor, backgroundColor: theme.surface, color: theme.text }]}
                  placeholder="Type a message…"
                  placeholderTextColor={theme.muted}
                  value={chatInput}
                  onChangeText={setChatInput}
                  maxLength={2000}
                />
                <TouchableOpacity
                  style={[styles.chatSend, { backgroundColor: theme.primary }, chatSending && { opacity: 0.5 }]}
                  onPress={handleSendChat}
                  disabled={chatSending || !chatInput.trim()}
                >
                  {chatSending ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Send size={16} color="#fff" strokeWidth={2} />
                  )}
                </TouchableOpacity>
              </View>
            </GlassCard>

            {/* Meta */}
            <GlassCard style={styles.detailCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Meta</Text>
              {[
                ['Paystack Ref', deal.paystack_reference || '—'],
                ['Created', deal.created_at || '—'],
                ['Funded', deal.funded_at || '—'],
                ['Delivered', deal.delivered_at || '—'],
                ['Completed', deal.completed_at || '—'],
              ].map(([label, value]) => (
                <View key={label} style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.muted }]}>{label}</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{value}</Text>
                </View>
              ))}
            </GlassCard>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingBottom: 24 },

  banner: { padding: 20, alignItems: 'center' },
  bannerCode: { fontSize: 13, fontWeight: '600', color: '#fff', opacity: 0.9, letterSpacing: 0.5 },
  bannerTitle: { fontSize: 22, fontWeight: '700', color: '#fff', marginTop: 4 },
  bannerStatus: { fontSize: 13, color: '#fff', marginTop: 6, opacity: 0.95 },

  detailCard: { marginHorizontal: 14, marginTop: 14, borderRadius: 16, borderWidth: 1, padding: 18 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 10 },
  desc: { fontSize: 14, lineHeight: 20 },
  divider: { height: 1, marginVertical: 12 },

  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  infoLabel: { fontSize: 14 },
  infoValue: { fontSize: 14, fontWeight: '600' },

  parties: { flexDirection: 'row', gap: 12 },
  party: { flex: 1, padding: 12, borderRadius: 12, alignItems: 'center' },
  roleLabel: { fontSize: 12, fontWeight: '600' },
  partyName: { fontSize: 15, fontWeight: '700', marginTop: 4 },
  partyMail: { fontSize: 12, marginTop: 4 },

  disputeBox: { padding: 12, borderRadius: 12, marginTop: 4 },
  disputeTitle: { fontWeight: '700', fontSize: 14, marginBottom: 4 },

  deliveryRow: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, borderRadius: 12, marginBottom: 8 },
  deliveryDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4, marginLeft: 8 },

  timelineRow: { flexDirection: 'row', marginBottom: 12, alignItems: 'flex-start' },
  timelineIconWrap: { marginRight: 10, marginTop: 2, alignItems: 'center', justifyContent: 'center' },
  timelineLine: { width: 2, marginRight: 10, marginTop: 4 },
  timelineLabel: { fontSize: 13, fontWeight: '600' },

  // Fee summary
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  feeLabel: { fontSize: 13 },
  feeValue: { fontSize: 13, fontWeight: '600' },
  feeTotal: { borderTopWidth: 1, paddingTop: 8, marginTop: 4 },
  feeTotalLabel: { fontSize: 14, fontWeight: '700' },
  feeTotalValue: { fontSize: 14, fontWeight: '800' },

  // Actions
  actionCol: { gap: 4 },
  gradientActionBtn: { borderRadius: 14, overflow: 'hidden' },
  actionBtnInner: { paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  actionBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  actionBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  fundHint: { fontSize: 12, marginTop: 8, textAlign: 'center' },
  completedBadge: { padding: 14, borderRadius: 12, alignItems: 'center' },

  // Delivery form
  deliveryForm: { borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 4 },
  deliveryInput: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 14, textAlignVertical: 'top', minHeight: 80, marginBottom: 10 },
  deliveryActions: { flexDirection: 'row', gap: 10 },
  deliveryCancel: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  deliverySubmit: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },

  // Chat
  chatScroll: { maxHeight: 400, marginBottom: 12 },
  chatBubble: { padding: 12, borderRadius: 14, marginBottom: 8, maxWidth: '85%', borderWidth: 1, borderColor: 'transparent' },
  chatSender: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  chatTime: { fontSize: 11, marginTop: 4 },
  chatBar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 10, gap: 8 },
  chatInput: { flex: 1, height: 44, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, fontSize: 14 },
  chatSend: { paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
});
