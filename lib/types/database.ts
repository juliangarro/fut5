// Tipos escritos a mano a partir de supabase/migrations/. Regenerar con
// `npx supabase gen types typescript --project-id <ref> > lib/types/database.ts`
// una vez exista un proyecto Supabase real, y luego reemplazar este archivo.
//
// Nota: cada tabla incluye `Relationships: []` aunque no se usen embeds de
// PostgREST (ver DECISIONS.md) porque supabase-js lo requiere estructuralmente
// para tipar bien `.from().select()/.insert()/.update()` — sin este campo la
// inferencia de tipos colapsa a `never` en vez de dar el tipo esperado.

export type RolUsuario = "futbolero" | "admin_cancha";
export type Posicion = "portero" | "defensa" | "medio" | "delantero" | "cualquiera";
export type VisibilidadPerfil = "publico" | "amigos";
export type EstadoSlot = "disponible" | "retenido" | "reservado" | "bloqueado";
export type EstadoReserva =
  | "creada"
  | "pendiente_validacion"
  | "confirmada"
  | "rechazada"
  | "expirada"
  | "cancelada";
export type CanalNotificacion = "push" | "email" | "in_app";
export type EstadoEnvioNotificacion = "pendiente" | "enviada" | "fallida";
export type ModoCobro = "individual" | "grupal";
export type OrigenReserva = "app" | "manual";
export type Asistencia = "llego" | "no_llego";
export type EstadoAporte = "pendiente" | "comprobante_subido" | "confirmado" | "rechazado";
export type TierSuscripcion = "pro" | "pro_plus";
export type EstadoSuscripcion = "activa" | "en_gracia" | "vencida";
export type AddonSuscripcion = "destacado" | "moderacion_reportes";
export type EstadoAddon = "activo" | "vencido";

export interface Database {
  public: {
    Tables: {
      usuarios: {
        Row: {
          id: string;
          rol: RolUsuario;
          nombre: string;
          telefono: string | null;
          email: string;
          auth_provider: string;
          created_at: string;
          posicion: Posicion | null;
          foto_path: string | null;
          visibilidad_perfil: VisibilidadPerfil;
          avisos_por_correo: boolean;
        };
        Insert: Record<string, never>; // se crea vía trigger on_auth_user_created
        Update: Partial<{
          nombre: string;
          telefono: string | null;
          posicion: Posicion | null;
          foto_path: string | null;
          visibilidad_perfil: VisibilidadPerfil;
          avisos_por_correo: boolean;
        }>;
        Relationships: [];
      };
      canchas: {
        Row: {
          id: string;
          admin_id: string;
          nombre: string;
          ubicacion: string | null; // geography(point) como WKT/GeoJSON según el select
          descripcion: string | null;
          amenidades: unknown;
          fotos: string[];
          numero_sinpe: string;
          politica_cancelacion: string | null;
          rating_promedio: number;
          created_at: string;
          provincia: string | null;
          canton: string | null;
        };
        Insert: {
          id?: string;
          admin_id: string;
          nombre: string;
          descripcion?: string | null;
          amenidades?: unknown;
          fotos?: string[];
          numero_sinpe: string;
          politica_cancelacion?: string | null;
          provincia?: string | null;
          canton?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["canchas"]["Insert"]>;
        Relationships: [];
      };
      slots: {
        Row: {
          id: string;
          cancha_id: string;
          fecha: string;
          hora_inicio: string;
          hora_fin: string;
          precio: number;
          estado: EstadoSlot;
          regla_recurrente_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          cancha_id: string;
          fecha: string;
          hora_inicio: string;
          hora_fin: string;
          precio: number;
          estado?: EstadoSlot;
          regla_recurrente_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["slots"]["Insert"]>;
        Relationships: [];
      };
      reservas: {
        Row: {
          id: string;
          /** null en reservas manuales (origen = 'manual'). */
          futbolero_id: string | null;
          slot_id: string;
          estado: EstadoReserva;
          comprobante_url: string | null;
          monto: number;
          motivo_rechazo: string | null;
          creada_at: string;
          comprobante_subido_at: string | null;
          expira_at: string | null;
          resuelta_at: string | null;
          modo_cobro: ModoCobro;
          token_cobro: string | null;
          cantidad_aportes: number | null;
          origen: OrigenReserva;
          cliente_nombre: string | null;
          cliente_telefono: string | null;
          asistencia: Asistencia | null;
          asistencia_marcada_at: string | null;
        };
        Insert: {
          id?: string;
          futbolero_id?: string | null;
          slot_id: string;
          monto: number;
          // Solo reservas manuales del dueño (migración 18): la policy exige
          // origen 'manual' + estado 'confirmada' + cliente_nombre.
          origen?: OrigenReserva;
          estado?: EstadoReserva;
          cliente_nombre?: string | null;
          cliente_telefono?: string | null;
        };
        Update: Partial<{
          comprobante_url: string;
          estado: EstadoReserva;
          motivo_rechazo: string;
          modo_cobro: ModoCobro;
          token_cobro: string;
          cantidad_aportes: number;
          asistencia: Asistencia | null;
        }>;
        Relationships: [];
      };
      aportes: {
        Row: {
          id: string;
          reserva_id: string;
          nombre: string;
          telefono: string | null;
          monto: number;
          estado: EstadoAporte;
          motivo_rechazo: string | null;
          comprobante_url: string | null;
          comprobante_subido_at: string | null;
          resuelto_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          reserva_id: string;
          nombre: string;
          telefono?: string | null;
          monto: number;
        };
        Update: Partial<{
          estado: EstadoAporte;
          motivo_rechazo: string | null;
          comprobante_url: string;
          comprobante_subido_at: string;
          resuelto_at: string;
        }>;
        Relationships: [];
      };
      configuracion: {
        Row: { clave: string; valor: string };
        Insert: { clave: string; valor: string };
        Update: Partial<{ valor: string }>;
        Relationships: [];
      };
      suscripciones: {
        Row: {
          admin_id: string;
          tier: TierSuscripcion;
          estado: EstadoSuscripcion;
          periodo_actual_fin: string;
          gracia_hasta: string | null;
          notas: string | null;
          created_at: string;
        };
        Insert: {
          admin_id: string;
          tier: TierSuscripcion;
          periodo_actual_fin: string;
          estado?: EstadoSuscripcion;
          gracia_hasta?: string | null;
          notas?: string | null;
        };
        Update: Partial<{
          tier: TierSuscripcion;
          estado: EstadoSuscripcion;
          periodo_actual_fin: string;
          gracia_hasta: string | null;
          notas: string | null;
        }>;
        Relationships: [];
      };
      addons_suscripcion: {
        Row: {
          id: string;
          admin_id: string;
          addon: AddonSuscripcion;
          cancha_id: string | null;
          estado: EstadoAddon;
          periodo_actual_fin: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_id: string;
          addon: AddonSuscripcion;
          cancha_id?: string | null;
          periodo_actual_fin: string;
          estado?: EstadoAddon;
        };
        Update: Partial<{
          estado: EstadoAddon;
          periodo_actual_fin: string;
        }>;
        Relationships: [];
      };
      reglas_horario: {
        Row: {
          id: string;
          cancha_id: string;
          dias_semana: number[];
          hora_inicio: string;
          hora_fin: string;
          duracion_bloque_minutos: number;
          precio: number;
          activa: boolean;
          created_at: string;
        };
        Insert: {
          cancha_id: string;
          dias_semana: number[];
          hora_inicio: string;
          hora_fin: string;
          duracion_bloque_minutos: number;
          precio: number;
          activa?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["reglas_horario"]["Insert"]>;
        Relationships: [];
      };
      perfiles_negocio: {
        Row: {
          admin_id: string;
          nombre_negocio: string;
          telefono_contacto: string | null;
          email_contacto: string | null;
          cedula: string | null;
          verificado: boolean;
          updated_at: string;
        };
        Insert: {
          admin_id: string;
          nombre_negocio: string;
          telefono_contacto?: string | null;
          email_contacto?: string | null;
          cedula?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["perfiles_negocio"]["Insert"]>;
        Relationships: [];
      };
      calificaciones: {
        Row: {
          id: string;
          cancha_id: string;
          futbolero_id: string;
          reserva_id: string;
          puntaje: number;
          comentario: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          cancha_id: string;
          futbolero_id: string;
          reserva_id: string;
          puntaje: number;
          comentario?: string | null;
        };
        Update: Partial<{ puntaje: number; comentario: string | null }>;
        Relationships: [];
      };
      notificaciones: {
        Row: {
          id: string;
          user_id: string;
          tipo: string;
          canal: CanalNotificacion;
          estado_envio: EstadoEnvioNotificacion;
          created_at: string;
          titulo: string;
          cuerpo: string;
          url: string | null;
          leida_at: string | null;
        };
        Insert: {
          user_id: string;
          tipo: string;
          canal: CanalNotificacion;
          estado_envio?: EstadoEnvioNotificacion;
          titulo: string;
          cuerpo: string;
          url?: string | null;
        };
        Update: Partial<{ leida_at: string | null }>;
        Relationships: [];
      };
      amistades: {
        Row: {
          id: string;
          solicitante_id: string;
          receptor_id: string;
          estado: "pendiente" | "aceptada";
          created_at: string;
          respondida_at: string | null;
        };
        Insert: { solicitante_id: string; receptor_id: string };
        Update: { estado: "aceptada" };
        Relationships: [];
      };
      equipos: {
        Row: {
          id: string;
          nombre: string;
          descripcion: string | null;
          imagen_path: string | null;
          capitan_id: string;
          token_invitacion: string;
          created_at: string;
        };
        Insert: { nombre: string; descripcion?: string | null; capitan_id: string };
        Update: Partial<{ nombre: string; descripcion: string | null; imagen_path: string | null }>;
        Relationships: [];
      };
      equipo_miembros: {
        Row: { equipo_id: string; user_id: string; rol: "capitan" | "miembro"; unido_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      partidos: {
        Row: { id: string; reserva_id: string; equipo_id: string; creado_por: string; cupo: number; created_at: string };
        Insert: { reserva_id: string; equipo_id: string; creado_por: string; cupo?: number };
        Update: Partial<{ cupo: number }>;
        Relationships: [];
      };
      partido_asistencia: {
        Row: { partido_id: string; user_id: string; va: boolean; respondido_at: string };
        Insert: { partido_id: string; user_id: string; va: boolean };
        Update: Partial<{ va: boolean }>;
        Relationships: [];
      };
      push_suscripciones: {
        Row: { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; created_at: string };
        Insert: { user_id: string; endpoint: string; p256dh: string; auth: string };
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      expirar_reservas_vencidas: {
        Args: Record<string, never>;
        Returns: void;
      };
      generar_slots_desde_reglas: {
        Args: { p_cancha_id?: string | null };
        Returns: number;
      };
      retirar_slots_de_regla: {
        Args: { p_regla_id: string };
        Returns: number;
      };
      buscar_jugadores: {
        Args: { p_q: string };
        Returns: { id: string; nombre: string; foto_path: string | null }[];
      };
      perfil_de_jugador: {
        Args: { p_id: string };
        Returns: { id: string; nombre: string; foto_path: string | null; posicion: Posicion | null; detalle_visible: boolean }[];
      };
      mis_contactos: {
        Args: Record<string, never>;
        Returns: {
          amistad_id: string;
          otro_id: string;
          nombre: string;
          foto_path: string | null;
          estado: "pendiente" | "aceptada";
          la_pedi_yo: boolean;
        }[];
      };
      equipo_por_invitacion: {
        Args: { p_token: string };
        Returns: { id: string; nombre: string; descripcion: string | null; imagen_path: string | null; miembros: number; ya_soy_miembro: boolean }[];
      };
      unirse_a_equipo: { Args: { p_token: string }; Returns: string };
      renovar_invitacion: { Args: { p_equipo_id: string }; Returns: string };
      miembros_de_equipo: {
        Args: { p_equipo_id: string };
        Returns: { user_id: string; nombre: string; foto_path: string | null; rol: "capitan" | "miembro" }[];
      };
      partidos_de_equipo: {
        Args: { p_equipo_id: string };
        Returns: {
          partido_id: string;
          reserva_id: string;
          cancha: string;
          fecha: string;
          hora_inicio: string;
          hora_fin: string;
          cupo: number;
          van: number;
          no_van: number;
          mi_respuesta: boolean | null;
          estado_reserva: EstadoReserva;
        }[];
      };
      asistencia_de_partido: {
        Args: { p_partido_id: string };
        Returns: { user_id: string; nombre: string; foto_path: string | null; va: boolean | null }[];
      };
      clientes_de_admin: {
        Args: Record<string, never>;
        Returns: {
          clave: string;
          futbolero_id: string | null;
          nombre: string;
          telefono: string | null;
          manual: boolean;
          confirmadas: number;
          ausencias: number;
          monto_total: number;
          primera_fecha: string;
          ultima_fecha: string;
        }[];
      };
      equipos_frecuentes_de_admin: {
        Args: Record<string, never>;
        Returns: { equipo_id: string; nombre: string; partidos: number; ultima_fecha: string }[];
      };
      resenas_de_cancha: {
        Args: { p_cancha_id: string; p_limite?: number };
        Returns: { id: string; puntaje: number; comentario: string | null; created_at: string; autor: string }[];
      };
      /** Solo service role: rutas públicas de /api/pago. */
      crear_aporte: {
        Args: { p_token: string; p_nombre: string; p_telefono?: string | null };
        Returns: { aporte_id: string; monto: number }[];
      };
      /** Solo service role. null si el token no existe; 0 si el monto ya está cubierto. */
      monto_proximo_aporte: { Args: { p_token: string }; Returns: number | null };
      /** Nombre de los jugadores que reservaron en canchas propias, y teléfono si pagaron. */
      jugadores_de_mis_canchas: {
        Args: { p_ids: string[] };
        Returns: { id: string; nombre: string; telefono: string | null }[];
      };
      vencer_suscripciones_y_addons: {
        Args: Record<string, never>;
        Returns: void;
      };
    };
  };
}
