export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      automacoes: {
        Row: {
          ativa: boolean
          botoes: NonNullable<Json>
          criado_em: string
          etiqueta_aplicar: string | null
          execucoes: number
          id: string
          nome: string
          organizacao_id: string
          palavras: string[]
          post_ig_id: string | null
          resposta_comentario: string | null
          resposta_dm: string
          tipo: Database["public"]["Enums"]["automacao_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          botoes?: NonNullable<Json>
          criado_em?: string
          etiqueta_aplicar?: string | null
          execucoes?: number
          id?: string
          nome: string
          organizacao_id?: string
          palavras?: string[]
          post_ig_id?: string | null
          resposta_comentario?: string | null
          resposta_dm?: string
          tipo: Database["public"]["Enums"]["automacao_tipo"]
          updated_at?: string
        }
        Update: {
          ativa?: boolean
          botoes?: NonNullable<Json>
          criado_em?: string
          etiqueta_aplicar?: string | null
          execucoes?: number
          id?: string
          nome?: string
          organizacao_id?: string
          palavras?: string[]
          post_ig_id?: string | null
          resposta_comentario?: string | null
          resposta_dm?: string
          tipo?: Database["public"]["Enums"]["automacao_tipo"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automacoes_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      contatos: {
        Row: {
          criado_em: string
          etiquetas: string[]
          foto_url: string | null
          id: string
          ig_id: string
          nome: string | null
          notas: string
          opt_out: boolean
          opt_out_em: string | null
          organizacao_id: string
          primeira_interacao: string
          ultima_interacao: string
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          etiquetas?: string[]
          foto_url?: string | null
          id?: string
          ig_id: string
          nome?: string | null
          notas?: string
          opt_out?: boolean
          opt_out_em?: string | null
          organizacao_id?: string
          primeira_interacao?: string
          ultima_interacao?: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          criado_em?: string
          etiquetas?: string[]
          foto_url?: string | null
          id?: string
          ig_id?: string
          nome?: string | null
          notas?: string
          opt_out?: boolean
          opt_out_em?: string | null
          organizacao_id?: string
          primeira_interacao?: string
          ultima_interacao?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contatos_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      conversas: {
        Row: {
          contato_id: string
          criado_em: string
          id: string
          janela_expira_em: string | null
          modo: Database["public"]["Enums"]["conversa_modo"]
          nao_lidas: number
          organizacao_id: string
          ultima_mensagem: string | null
          ultima_msg_em: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contato_id: string
          criado_em?: string
          id?: string
          janela_expira_em?: string | null
          modo?: Database["public"]["Enums"]["conversa_modo"]
          nao_lidas?: number
          organizacao_id?: string
          ultima_mensagem?: string | null
          ultima_msg_em?: string | null
          updated_at?: string
        }
        Update: {
          contato_id?: string
          criado_em?: string
          id?: string
          janela_expira_em?: string | null
          modo?: Database["public"]["Enums"]["conversa_modo"]
          nao_lidas?: number
          organizacao_id?: string
          ultima_mensagem?: string | null
          ultima_msg_em?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversas_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: true
            referencedRelation: "contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversas_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      convites: {
        Row: {
          aceito_em: string | null
          aceito_por: string | null
          criado_em: string
          criado_por: string
          email: string
          expira_em: string
          id: string
          nome_empresa: string | null
          organizacao_id: string | null
          papel: Database["public"]["Enums"]["app_role"]
          token: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string | null
          aceito_por?: string | null
          criado_em?: string
          criado_por?: string
          email: string
          expira_em?: string
          id?: string
          nome_empresa?: string | null
          organizacao_id?: string | null
          papel?: Database["public"]["Enums"]["app_role"]
          token?: string
        }
        Update: {
          aceito_em?: string | null
          aceito_por?: string | null
          criado_em?: string
          criado_por?: string
          email?: string
          expira_em?: string
          id?: string
          nome_empresa?: string | null
          organizacao_id?: string | null
          papel?: Database["public"]["Enums"]["app_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "convites_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      eventos_webhook: {
        Row: {
          criado_em: string
          erro: string | null
          evento_id: string | null
          id: string
          organizacao_id: string
          payload: Json | null
          processado: boolean
          tipo: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          erro?: string | null
          evento_id?: string | null
          id?: string
          organizacao_id?: string
          payload?: Json | null
          processado?: boolean
          tipo: string
        }
        Update: {
          criado_em?: string
          erro?: string | null
          evento_id?: string | null
          id?: string
          organizacao_id?: string
          payload?: Json | null
          processado?: boolean
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "eventos_webhook_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      ig_config: {
        Row: {
          access_token: string
          conta_username: string | null
          id: string
          ig_user_id: string
          organizacao_id: string
          page_access_token: string | null
          page_id: string | null
          token_gerado_em: string
          ultima_execucao_motor: string | null
          ultima_execucao_resultado: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          conta_username?: string | null
          id?: string
          ig_user_id: string
          organizacao_id?: string
          page_access_token?: string | null
          page_id?: string | null
          token_gerado_em?: string
          ultima_execucao_motor?: string | null
          ultima_execucao_resultado?: Json | null
          updated_at?: string
        }
        Update: {
          access_token?: string
          conta_username?: string | null
          id?: string
          ig_user_id?: string
          organizacao_id?: string
          page_access_token?: string | null
          page_id?: string | null
          token_gerado_em?: string
          ultima_execucao_motor?: string | null
          ultima_execucao_resultado?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ig_config_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      membros: {
        Row: {
          criado_em: string
          organizacao_id: string
          papel: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          organizacao_id: string
          papel?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          criado_em?: string
          organizacao_id?: string
          papel?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membros_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens: {
        Row: {
          apagada: boolean
          conversa_id: string
          criado_em: string
          direcao: Database["public"]["Enums"]["msg_direcao"]
          enviada_por: Database["public"]["Enums"]["msg_autor"] | null
          id: string
          mid: string | null
          organizacao_id: string
          payload_bruto: Json | null
          texto: string
        }
        ComputedFields: never
        Insert: {
          apagada?: boolean
          conversa_id: string
          criado_em?: string
          direcao: Database["public"]["Enums"]["msg_direcao"]
          enviada_por?: Database["public"]["Enums"]["msg_autor"] | null
          id?: string
          mid?: string | null
          organizacao_id?: string
          payload_bruto?: Json | null
          texto?: string
        }
        Update: {
          apagada?: boolean
          conversa_id?: string
          criado_em?: string
          direcao?: Database["public"]["Enums"]["msg_direcao"]
          enviada_por?: Database["public"]["Enums"]["msg_autor"] | null
          id?: string
          mid?: string | null
          organizacao_id?: string
          payload_bruto?: Json | null
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "conversas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_oauth_states: {
        Row: {
          access_token: string | null
          consumido_em: string | null
          criado_em: string
          criado_por: string
          erro: string | null
          organizacao_id: string
          paginas: Json | null
          redirect_uri: string
          state: string
          status: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          consumido_em?: string | null
          criado_em?: string
          criado_por: string
          erro?: string | null
          organizacao_id?: string
          paginas?: Json | null
          redirect_uri: string
          state: string
          status?: string
        }
        Update: {
          access_token?: string | null
          consumido_em?: string | null
          criado_em?: string
          criado_por?: string
          erro?: string | null
          organizacao_id?: string
          paginas?: Json | null
          redirect_uri?: string
          state?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_oauth_states_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacoes: {
        Row: {
          criado_em: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          nome: string
        }
        Update: {
          criado_em?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      post_tentativas: {
        Row: {
          criado_em: string
          criado_por: string | null
          detalhe: Json | null
          etapa: string | null
          evento: Database["public"]["Enums"]["tentativa_evento"]
          id: string
          mensagem: string
          organizacao_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          detalhe?: Json | null
          etapa?: string | null
          evento: Database["public"]["Enums"]["tentativa_evento"]
          id?: string
          mensagem?: string
          organizacao_id?: string
          post_id: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          detalhe?: Json | null
          etapa?: string | null
          evento?: Database["public"]["Enums"]["tentativa_evento"]
          id?: string
          mensagem?: string
          organizacao_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_tentativas_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_tentativas_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts_agendados"
            referencedColumns: ["id"]
          },
        ]
      }
      posts_agendados: {
        Row: {
          agendado_para: string | null
          comentarios: number | null
          compartilhamentos: number | null
          container_id: string | null
          criado_em: string
          criado_por: string | null
          curtidas: number | null
          erro_msg: string | null
          hashtags: string
          id: string
          instagram_media_id: string | null
          instagram_permalink: string | null
          legenda: string
          media_id: string | null
          metricas_em: string | null
          midia_itens: Json | null
          organizacao_id: string
          permalink: string | null
          publicado_em: string | null
          removido_no_instagram: boolean
          reposts: number | null
          status: Database["public"]["Enums"]["post_status"]
          tipo_midia: string
          titulo: string | null
          updated_at: string
          verificado_em: string | null
          video_path: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          agendado_para?: string | null
          comentarios?: number | null
          compartilhamentos?: number | null
          container_id?: string | null
          criado_em?: string
          criado_por?: string | null
          curtidas?: number | null
          erro_msg?: string | null
          hashtags?: string
          id?: string
          instagram_media_id?: string | null
          instagram_permalink?: string | null
          legenda?: string
          media_id?: string | null
          metricas_em?: string | null
          midia_itens?: Json | null
          organizacao_id?: string
          permalink?: string | null
          publicado_em?: string | null
          removido_no_instagram?: boolean
          reposts?: number | null
          status?: Database["public"]["Enums"]["post_status"]
          tipo_midia?: string
          titulo?: string | null
          updated_at?: string
          verificado_em?: string | null
          video_path?: string | null
          video_url?: string | null
        }
        Update: {
          agendado_para?: string | null
          comentarios?: number | null
          compartilhamentos?: number | null
          container_id?: string | null
          criado_em?: string
          criado_por?: string | null
          curtidas?: number | null
          erro_msg?: string | null
          hashtags?: string
          id?: string
          instagram_media_id?: string | null
          instagram_permalink?: string | null
          legenda?: string
          media_id?: string | null
          metricas_em?: string | null
          midia_itens?: Json | null
          organizacao_id?: string
          permalink?: string | null
          publicado_em?: string | null
          removido_no_instagram?: boolean
          reposts?: number | null
          status?: Database["public"]["Enums"]["post_status"]
          tipo_midia?: string
          titulo?: string | null
          updated_at?: string
          verificado_em?: string | null
          video_path?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_agendados_organizacao_id_fkey"
            columns: ["organizacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          criado_em: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          criado_em?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aceitar_convite: { Args: { _token: string }; Returns: string }
      current_role_of: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      eh_dono_plataforma: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      minha_organizacao: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      app_role: "admin" | "editor" | "pendente"
      automacao_tipo: "gatilho_comentario" | "palavra_chave_dm" | "boas_vindas"
      conversa_modo: "automatico" | "humano"
      msg_autor: "robo" | "humano"
      msg_direcao: "recebida" | "enviada"
      post_status:
        | "rascunho"
        | "agendado"
        | "processando"
        | "publicado"
        | "erro"
      tentativa_evento: "falha" | "reenvio" | "publicado" | "removido"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "editor", "pendente"],
      automacao_tipo: ["gatilho_comentario", "palavra_chave_dm", "boas_vindas"],
      conversa_modo: ["automatico", "humano"],
      msg_autor: ["robo", "humano"],
      msg_direcao: ["recebida", "enviada"],
      post_status: ["rascunho", "agendado", "processando", "publicado", "erro"],
      tentativa_evento: ["falha", "reenvio", "publicado", "removido"],
    },
  },
} as const
