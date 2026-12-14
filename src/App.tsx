import { useCallback, useEffect, useState } from 'react';
import { BuildingCards } from './components/BuildingCards';
import { BookingDetailModal } from './components/BookingDetailModal';
import { BookingModal } from './components/BookingModal';
import { Header, type MainTab } from './components/Header';
import { LoginModal } from './components/LoginModal';
import { MessageLogDrawer } from './components/MessageLogDrawer';
import { ReservationLogView } from './components/ReservationLogView';
import {
  ResourceTimeline,
  type TimelineCategoryFilter,
  type TimelineViewMode,
} from './components/ResourceTimeline';
import { SuperadminPanel } from './components/SuperadminPanel';
import { UnreadRequestsModal } from './components/UnreadRequestsModal';
import { INITIAL_BUILDINGS, INITIAL_ROOMS } from './data/rooms';
import { api } from './lib/api';
import { formatWibDate } from './lib/reservationRules';
import type {
  Building,
  Reservation,
  ReservationHistory,
  Room,
  SlotRequest,
  User,
} from './types/domain';

const USER_STORAGE_KEY = 'delta_room_resv_user_name';

export function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [buildings, setBuildings] = useState<Building[]>(INITIAL_BUILDINGS);
  const [rooms, setRooms] = useState<Room[]>(INITIAL_ROOMS);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [history, setHistory] = useState<ReservationHistory[]>([]);
  const [requests, setRequests] = useState<SlotRequest[]>([]);

  const [activeTab, setActiveTab] = useState<MainTab>('timeline');
  const [selectedDate, setSelectedDate] = useState(() =>
    formatWibDate(new Date().toISOString())
  );
  const [viewMode, setViewMode] = useState<TimelineViewMode>('DAY');
  const [categoryFilter, setCategoryFilter] =
    useState<TimelineCategoryFilter>('ALL');

  const [bookingModalState, setBookingModalState] = useState<{
    open: boolean;
    roomId?: string;
    date?: string;
    startHHMM?: string;
    editing?: Reservation | null;
  }>({ open: false });

  const [selectedReservation, setSelectedReservation] =
    useState<Reservation | null>(null);
  const [messageLogOpen, setMessageLogOpen] = useState(false);
  const [dismissedUnreadPopup, setDismissedUnreadPopup] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      const [uRes, rRes, resvRes, reqRes] = await Promise.all([
        api.getUsers(),
        api.getRooms(),
        api.getReservations(),
        api.getSlotRequests(),
      ]);
      setUsers(uRes.users);
      setBuildings(rRes.buildings);
      setRooms(rRes.rooms);
      setReservations(resvRes.reservations);
      setHistory(resvRes.history);
      setRequests(reqRes.requests);

      const savedName = localStorage.getItem(USER_STORAGE_KEY);
      if (savedName) {
        const found = uRes.users.find((u) => u.name === savedName);
        if (found && found.role !== 'Superadmin') {
          setCurrentUser(found);
        } else if (!found) {
          localStorage.removeItem(USER_STORAGE_KEY);
          setShowLoginModal(true);
        } else {
          setShowLoginModal(true);
        }
      } else {
        setShowLoginModal(true);
      }
      setBannerError(null);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Gagal memuat data dari server.'
      );
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  async function handleLogin(payload: {
    name: string;
    role?: string;
    pin?: string;
  }) {
    const res = await api.loginOrRegister(payload);
    localStorage.setItem(USER_STORAGE_KEY, res.user.name);
    setCurrentUser(res.user);
    setShowLoginModal(false);
    setDismissedUnreadPopup(false);
    const uRes = await api.getUsers();
    setUsers(uRes.users);
  }

  async function handleSaveBooking(payload: {
    editingId?: string;
    room_id: string;
    attendee_tag: string;
    activity_type: 'MEETING' | 'TRAINING';
    title: string;
    dates: string[];
    start_hhmm: string;
    end_hhmm: string;
    pin?: string;
  }) {
    if (!currentUser) return;
    if (payload.editingId) {
      await api.editReservation({
        id: payload.editingId,
        user_id: currentUser.id,
        pin: payload.pin,
        title: payload.title,
        attendee_tag: payload.attendee_tag,
        activity_type: payload.activity_type,
        date: payload.dates[0],
        start_hhmm: payload.start_hhmm,
        end_hhmm: payload.end_hhmm,
      });
    } else {
      await api.createReservation({
        room_id: payload.room_id,
        user_id: currentUser.id,
        attendee_tag: payload.attendee_tag,
        activity_type: payload.activity_type,
        title: payload.title,
        dates: payload.dates,
        start_hhmm: payload.start_hhmm,
        end_hhmm: payload.end_hhmm,
        pin: payload.pin,
      });
    }
    const resvRes = await api.getReservations();
    setReservations(resvRes.reservations);
    setHistory(resvRes.history);
  }

  async function handleCancelReservation(id: string, pin?: string) {
    if (!currentUser) return;
    await api.cancelReservation({ id, user_id: currentUser.id, pin });
    const resvRes = await api.getReservations();
    setReservations(resvRes.reservations);
    setHistory(resvRes.history);
  }

  async function handleCancelGroup(group_id: string, pin?: string) {
    if (!currentUser) return;
    await api.cancelGroup({ group_id, user_id: currentUser.id, pin });
    const resvRes = await api.getReservations();
    setReservations(resvRes.reservations);
    setHistory(resvRes.history);
  }

  async function handleCreateSlotRequest(
    reservation_id: string,
    proposed_booking: {
      title: string;
      activity_type: 'MEETING' | 'TRAINING';
      attendee_tag: string;
      date: string;
      start_hhmm: string;
      end_hhmm: string;
      pin?: string;
    }
  ) {
    if (!currentUser) return;
    await api.createSlotRequest({
      reservation_id,
      requester_id: currentUser.id,
      proposed_booking,
    });
    const reqRes = await api.getSlotRequests();
    setRequests(reqRes.requests);
  }

  async function handleRespondRequest(
    id: string,
    response: 'KEPT' | 'CANCELLED'
  ) {
    if (!currentUser) return;
    await api.respondSlotRequest({ id, user_id: currentUser.id, response });
    const [reqRes, resvRes] = await Promise.all([
      api.getSlotRequests(),
      api.getReservations(),
    ]);
    setRequests(reqRes.requests);
    setReservations(resvRes.reservations);
    setHistory(resvRes.history);
  }

  const unreadRequestsForUser = currentUser
    ? requests.filter(
        (r) =>
          r.recipient_id === currentUser.id &&
          r.response === 'PENDING' &&
          !r.read_at
      )
    : [];

  async function handleDismissUnreadPopup() {
    setDismissedUnreadPopup(true);
    if (unreadRequestsForUser.length > 0) {
      await api.markRequestsRead(unreadRequestsForUser.map((r) => r.id));
      const reqRes = await api.getSlotRequests();
      setRequests(reqRes.requests);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header
        currentUser={currentUser}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onNewBooking={() =>
          setBookingModalState({ open: true, date: selectedDate })
        }
        onToggleMessageLog={() => setMessageLogOpen((v) => !v)}
        unreadCount={unreadRequestsForUser.length}
        onSwitchUser={() => setShowLoginModal(true)}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
        {bannerError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs px-4 py-3 rounded-xl">
            {bannerError}
          </div>
        )}

        {activeTab === 'timeline' && (
          <>
            <BuildingCards
              buildings={buildings}
              rooms={rooms}
              reservations={reservations}
              selectedDate={selectedDate}
              onQuickBook={(room) =>
                setBookingModalState({
                  open: true,
                  roomId: room.id,
                  date: selectedDate,
                })
              }
            />
            <ResourceTimeline
              buildings={buildings}
              rooms={rooms}
              reservations={reservations}
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
              onSelectEmptySlot={(room, date, startHHMM) =>
                setBookingModalState({
                  open: true,
                  roomId: room.id,
                  date,
                  startHHMM,
                })
              }
              onSelectReservation={(res) => setSelectedReservation(res)}
            />
          </>
        )}

        {activeTab === 'log' && (
          <ReservationLogView
            buildings={buildings}
            rooms={rooms}
            reservations={reservations}
            history={history}
          />
        )}

        {activeTab === 'superadmin' && currentUser?.role === 'Superadmin' && (
          <SuperadminPanel
            buildings={buildings}
            rooms={rooms}
            users={users}
            currentUser={currentUser}
            onToggleRoomActive={async (room) => {
              await api.updateRoom({
                actor_id: currentUser.id,
                id: room.id,
                is_active: !room.is_active,
              });
              const rRes = await api.getRooms();
              setRooms(rRes.rooms);
            }}
            onCreateRoom={async (payload) => {
              await api.createRoom({ actor_id: currentUser.id, ...payload });
              const rRes = await api.getRooms();
              setRooms(rRes.rooms);
            }}
            onDeleteUser={async (userId) => {
              await api.deleteUser(currentUser.id, userId);
              const uRes = await api.getUsers();
              setUsers(uRes.users);
            }}
          />
        )}
      </main>

      {(showLoginModal || !currentUser) && (
        <LoginModal
          existingUsers={users}
          onLogin={handleLogin}
          onClose={currentUser ? () => setShowLoginModal(false) : undefined}
        />
      )}

      {bookingModalState.open && currentUser && (
        <BookingModal
          currentUser={currentUser}
          rooms={rooms}
          initialRoomId={bookingModalState.roomId}
          initialDate={bookingModalState.date ?? selectedDate}
          initialStartHHMM={bookingModalState.startHHMM}
          editingReservation={bookingModalState.editing}
          onClose={() => setBookingModalState({ open: false })}
          onSave={handleSaveBooking}
        />
      )}

      {selectedReservation && currentUser && (
        <BookingDetailModal
          reservation={selectedReservation}
          room={rooms.find((r) => r.id === selectedReservation.room_id)}
          currentUser={currentUser}
          onClose={() => setSelectedReservation(null)}
          onEdit={(res) => {
            setSelectedReservation(null);
            setBookingModalState({ open: true, editing: res });
          }}
          onCancel={handleCancelReservation}
          onCancelGroup={handleCancelGroup}
          onRequestSlot={handleCreateSlotRequest}
        />
      )}

      {currentUser && (
        <MessageLogDrawer
          open={messageLogOpen}
          onClose={() => setMessageLogOpen(false)}
          requests={requests}
          currentUser={currentUser}
          onRespond={handleRespondRequest}
        />
      )}

      {currentUser && !dismissedUnreadPopup && unreadRequestsForUser.length > 0 && (
        <UnreadRequestsModal
          requests={unreadRequestsForUser}
          onRespond={handleRespondRequest}
          onClose={handleDismissUnreadPopup}
        />
      )}
    </div>
  );
}

export default App;

