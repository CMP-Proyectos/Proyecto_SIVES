import React, { useRef } from 'react';
import { styles } from '../../../theme/styles';
import { isCuadroTexto, isEncuesta, getOpcionesSeleccion, isRegistroUsuarios } from "../../../utils/activity";
import { ActivityDynamicFields } from './ActivityDynamicFields';

interface Props {
  open: boolean;
  previewUrl: string;
  comment: string;
  latitud : number | null;
  longitud : number | null;
  Actividad: string;
  Grupo: string;
  especificacion: string;
  onLatitudChange: (val: number | null) => void;
  onLongitudChange: (val: number | null) => void;
  onEspecificacionChange: (val: string) =>void;
  onCommentChange: (val: string) => void;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
  onSave: () => void;
  isSaving?: boolean;
  isMultiFile?: boolean;
  additionalPreviewUrls?: string[];
  existingSecondaryUrls?: string[];
  existingSecondaryImages?: {
    id?: number;
    url: string;
    path: string;
    orden: number;
  }[];
  secondaryReplacements?: {
    [id: number]: { file: File; previewUrl: string };
  };
  onDeleteExistingSecondary?: (id: number) => void;
  onReplaceExistingSecondary?: (id: number, file: File) => void;
  onRevertExistingSecondary?: (id: number) => void;
  onAdditionalFilesSelect?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveAdditionalFile?: (index: number) => void;
  editDni?: string;
  editNombre?: string;
  editTipoPredio?: string;
  onDniChange?: (val: string) => void;
  onNombreChange?: (val: string) => void;
  onTipoPredioChange?: (val: string) => void;
}

export const PhotoEditModal = ({
  open,
  previewUrl,
  comment,
  latitud,
  longitud,
  Actividad,
  Grupo,
  especificacion,
  onLatitudChange,
  onLongitudChange,
  onEspecificacionChange,
  onCommentChange,
  onFileSelect,
  onClose,
  onSave,
  isSaving = false,
  isMultiFile = false,
  additionalPreviewUrls = [],
  existingSecondaryUrls = [],
  existingSecondaryImages = [],
  secondaryReplacements = {},
  onDeleteExistingSecondary,
  onReplaceExistingSecondary,
  onRevertExistingSecondary,
  onAdditionalFilesSelect,
  onRemoveAdditionalFile,
  editDni,
  editNombre,
  editTipoPredio,
  onDniChange,
  onNombreChange,
  onTipoPredioChange,
}: Props) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const additionalFileInputRef = useRef<HTMLInputElement>(null);
  const replaceSecondaryFileInputRef = useRef<HTMLInputElement>(null);
  const [replacingSecondaryId, setReplacingSecondaryId] = React.useState<number | null>(null);

  const handleTriggerReplaceSecondary = (id?: number) => {
    if (id === undefined) return;
    setReplacingSecondaryId(id);
    replaceSecondaryFileInputRef.current?.click();
  };

  const handleSecondaryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && replacingSecondaryId !== null) {
      onReplaceExistingSecondary?.(replacingSecondaryId, file);
    }
    setReplacingSecondaryId(null);
    e.target.value = "";
  };

  const isPatActivity = isCuadroTexto({ Nombre_Actividad: Actividad, Grupo });
  const isEncuestaActivity = isEncuesta({ Nombre_Actividad: Actividad, Grupo });
  const isSeleccion = getOpcionesSeleccion({ Nombre_Actividad: Actividad, Grupo });
  const isRegistro = isRegistroUsuarios({ Nombre_Actividad: Actividad, Grupo });

  if (!open) return null;

  return (

    <div style={styles.modalOverlay}>
      <div 
        style={{ 
          ...styles.modalCard, 
          maxHeight: '90vh', 
          overflowY: 'auto'
        }}
      >
        <h3 style={styles.heading}>Editar Registro</h3>

        {previewUrl && (
          <img
            src={previewUrl}
            style={{
              width: '100%',
              borderRadius: '4px',
              marginBottom: '12px',
              border: '1px solid #CBD5E1',
            }}
            alt="Preview"
          />
        )}

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isSaving}
          style={{
            ...styles.btnSecondary,
            width: '100%',
            marginBottom: '16px',
            opacity: isSaving ? 0.6 : 1,
            cursor: isSaving ? 'not-allowed' : 'pointer',
          }}
        >
          Cambiar Archivo / Foto
        </button>

        <input
          ref={fileInputRef}
          type="file"
          onChange={onFileSelect}
          style={{ display: 'none' }}
          accept="*/*"
        />

        {isMultiFile && (
          <div style={{
            marginBottom: '16px',
            padding: '12px',
            backgroundColor: '#F8FAFC',
            borderRadius: '8px',
            border: '1px solid #E2E8F0',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <label style={{ ...styles.label, margin: 0, fontWeight: '700', fontSize: '12px' }}>
                Archivos Adicionales
              </label>
              <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>
                {(existingSecondaryImages.length > 0 ? existingSecondaryImages.length : existingSecondaryUrls.length) + additionalPreviewUrls.length + 1} de 4 archivos
              </span>
            </div>

            {existingSecondaryImages.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '10px' }}>
                {existingSecondaryImages.map((img, idx) => {
                  const replacement = img.id ? secondaryReplacements?.[img.id] : undefined;
                  const isReplaced = Boolean(replacement);
                  const displayUrl = replacement ? replacement.previewUrl : img.url;

                  return (
                    <div 
                      key={`existing-${img.id || idx}`} 
                      style={{ 
                        position: 'relative', 
                        borderRadius: '4px', 
                        overflow: 'hidden', 
                        border: isReplaced ? '2px solid #3B82F6' : '1px solid #CBD5E1',
                        backgroundColor: '#FFFFFF',
                      }}
                    >
                      <img
                        src={displayUrl}
                        alt={`Secundaria ${idx + 1}`}
                        style={{
                          width: '100%',
                          height: '84px',
                          objectFit: 'cover',
                          display: 'block',
                        }}
                      />

                      {/* Botón eliminar imagen existente */}
                      {img.id !== undefined && (
                        <button
                          type="button"
                          onClick={() => onDeleteExistingSecondary?.(img.id!)}
                          disabled={isSaving}
                          title="Eliminar archivo adicional"
                          style={{
                            position: 'absolute',
                            top: '4px',
                            right: '4px',
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: '#EF4444',
                            color: '#FFFFFF',
                            border: 'none',
                            cursor: isSaving ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '13px',
                            fontWeight: '700',
                            lineHeight: 1,
                            padding: 0,
                            boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                          }}
                        >
                          ×
                        </button>
                      )}

                      {/* Barra inferior con estado y acción de cambiar / revertir */}
                      <div style={{
                        position: 'absolute',
                        bottom: '4px',
                        left: '4px',
                        right: '4px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '4px',
                      }}>
                        <span style={{
                          backgroundColor: isReplaced ? 'rgba(59, 130, 246, 0.9)' : 'rgba(15, 23, 42, 0.75)',
                          color: '#FFFFFF',
                          fontSize: '9px',
                          fontWeight: '700',
                          padding: '2px 5px',
                          borderRadius: '3px',
                        }}>
                          {isReplaced ? 'Editado' : 'Existente'}
                        </span>

                        <div style={{ display: 'flex', gap: '3px' }}>
                          {isReplaced && img.id !== undefined && (
                            <button
                              type="button"
                              onClick={() => onRevertExistingSecondary?.(img.id!)}
                              disabled={isSaving}
                              title="Revertir a original"
                              style={{
                                backgroundColor: 'rgba(239, 68, 68, 0.85)',
                                color: '#FFFFFF',
                                fontSize: '9px',
                                fontWeight: '700',
                                padding: '2px 5px',
                                borderRadius: '3px',
                                border: 'none',
                                cursor: isSaving ? 'not-allowed' : 'pointer',
                              }}
                            >
                              Revertir
                            </button>
                          )}
                          {img.id !== undefined && (
                            <button
                              type="button"
                              onClick={() => handleTriggerReplaceSecondary(img.id)}
                              disabled={isSaving}
                              title="Cambiar este archivo"
                              style={{
                                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                                color: '#FFFFFF',
                                fontSize: '9px',
                                fontWeight: '700',
                                padding: '2px 5px',
                                borderRadius: '3px',
                                border: 'none',
                                cursor: isSaving ? 'not-allowed' : 'pointer',
                              }}
                            >
                              Cambiar
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : existingSecondaryUrls.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '10px' }}>
                {existingSecondaryUrls.map((url, idx) => (
                  <div key={`existing-${idx}`} style={{ position: 'relative' }}>
                    <img
                      src={url}
                      alt={`Secundaria ${idx + 1}`}
                      style={{
                        width: '100%',
                        height: '80px',
                        objectFit: 'cover',
                        borderRadius: '4px',
                        border: '1px solid #CBD5E1',
                      }}
                    />
                    <span style={{
                      position: 'absolute',
                      bottom: '4px',
                      left: '4px',
                      backgroundColor: 'rgba(15, 23, 42, 0.75)',
                      color: '#FFFFFF',
                      fontSize: '9px',
                      fontWeight: '700',
                      padding: '2px 6px',
                      borderRadius: '4px',
                    }}>
                      Existente
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {additionalPreviewUrls.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '10px' }}>
                {additionalPreviewUrls.map((url, idx) => (
                  <div key={`new-${idx}`} style={{ position: 'relative' }}>
                    <img
                      src={url}
                      alt={`Nuevo ${idx + 1}`}
                      style={{
                        width: '100%',
                        height: '80px',
                        objectFit: 'cover',
                        borderRadius: '4px',
                        border: '2px solid #3B82F6',
                      }}
                    />
                    <button
                      onClick={() => onRemoveAdditionalFile?.(idx)}
                      style={{
                        position: 'absolute',
                        top: '-6px',
                        right: '-6px',
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        backgroundColor: '#EF4444',
                        color: '#FFFFFF',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '12px',
                        fontWeight: '700',
                        lineHeight: 1,
                        padding: 0,
                      }}
                    >
                      ×
                    </button>
                    <span style={{
                      position: 'absolute',
                      bottom: '4px',
                      left: '4px',
                      backgroundColor: 'rgba(59, 130, 246, 0.85)',
                      color: '#FFFFFF',
                      fontSize: '9px',
                      fontWeight: '700',
                      padding: '2px 6px',
                      borderRadius: '4px',
                    }}>
                      Nuevo
                    </span>
                  </div>
                ))}
              </div>
            )}

            {((existingSecondaryImages.length > 0 ? existingSecondaryImages.length : existingSecondaryUrls.length) + additionalPreviewUrls.length) < 3 && (
              <button
                onClick={() => additionalFileInputRef.current?.click()}
                disabled={isSaving}
                style={{
                  ...styles.btnSecondary,
                  width: '100%',
                  margin: 0,
                  fontSize: '12px',
                  height: '36px',
                  opacity: isSaving ? 0.6 : 1,
                  cursor: isSaving ? 'not-allowed' : 'pointer',
                }}
              >
                + Agregar Archivo
              </button>
            )}

            <input
              ref={additionalFileInputRef}
              type="file"
              multiple
              onChange={onAdditionalFilesSelect}
              style={{ display: 'none' }}
              accept="*/*"
            />

            <input
              ref={replaceSecondaryFileInputRef}
              type="file"
              onChange={handleSecondaryFileChange}
              style={{ display: 'none' }}
              accept="*/*"
            />
          </div>
        )}

        <label style={styles.label}>Comentario</label>
        <input
          value={comment}
          onChange={(e) => onCommentChange(e.target.value)}
          style={styles.input}
        />

        <label style={styles.label}>Latitud</label>
        <input
          type="number"
          step="any"
          value={latitud ?? ""}
          onChange={(e) => {
            const valor = e.target.value;
            onLatitudChange?.(valor === "" ? null : parseFloat(valor));
          }}
          style={styles.input}
        />

        <label style={styles.label}>Longitud</label>
        <input
          type="number"
          step="any"
          value={longitud ?? ""}
          onChange={(e) => {
            const valor = e.target.value;
            onLongitudChange?.(valor === "" ? null : parseFloat(valor));
          }}
          style={styles.input}
        />

          {isRegistro && (
            <div style={{
              marginTop: '14px',
              padding: '16px',
              backgroundColor: '#F8FAFC',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
            }}>
              <label style={{ ...styles.label, fontWeight: '700', fontSize: '13px', marginBottom: '12px', display: 'block' }}>
                Detalles de Padrón / Usuario
              </label>

              <div style={{ marginBottom: '12px' }}>
                <label style={styles.label}>Documento de Identidad (DNI)</label>
                <input
                  type="text"
                  value={editDni ?? ""}
                  onChange={(e) => onDniChange?.(e.target.value)}
                  placeholder="Ingrese el DNI"
                  style={styles.input}
                />
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={styles.label}>Nombre Completo</label>
                <input
                  type="text"
                  value={editNombre ?? ""}
                  onChange={(e) => onNombreChange?.(e.target.value)}
                  placeholder="Ingrese el nombre completo"
                  style={styles.input}
                />
              </div>

              <div>
                <label style={styles.label}>Tipo de Predio</label>
                <select
                  value={editTipoPredio ?? ""}
                  onChange={(e) => onTipoPredioChange?.(e.target.value)}
                  style={styles.input}
                >
                  <option value="" disabled>Seleccione tipo de predio...</option>
                  <option value="VI">Vivienda</option>
                  <option value="VD">No Vivienda</option>
                </select>
              </div>
            </div>
          )}

          <ActivityDynamicFields
            isPatActivity={isPatActivity}
            isEncuesta={isEncuestaActivity}
            isSeleccion={isSeleccion}
            value={especificacion}
            onChange={onEspecificacionChange}
          />

        <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
          <button 
            onClick={onClose} 
            disabled={isSaving}
            style={{ 
              ...styles.btnSecondary, 
              width: '50%',
              opacity: isSaving ? 0.6 : 1,
              cursor: isSaving ? 'not-allowed' : 'pointer',
            }}
          >
            Cancelar
          </button>
          <button 
            onClick={onSave} 
            disabled={isSaving}
            style={{ 
              ...styles.btnPrimary, 
              width: '50%', 
              marginTop: 0,
              opacity: isSaving ? 0.7 : 1,
              cursor: isSaving ? 'not-allowed' : 'pointer',
              backgroundColor: isSaving ? '#64748B' : styles.btnPrimary.backgroundColor,
            }}
          >
            {isSaving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
};