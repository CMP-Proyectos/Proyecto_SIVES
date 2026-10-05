import React, { useMemo, useState, useEffect } from 'react';
import { styles } from '../../../theme/styles';
import type { UserRecord } from '../../../types/records.types';
import { useReportFlow } from "../../../hooks/useReportFlow";
import { isRegistroUsuarios } from '../../../utils/activity';
import { supabase } from '../../../services/supabaseClient';
import JSZip from 'jszip';

interface Props {
    records: UserRecord[];
    isLoading: boolean;
    selectedRecordId: number | null;
    onSelectRecord: (id: number | null) => void;
    onDelete: (rec: UserRecord) => void;
    onEdit: () => void;
    actualizarEstado: (
        idRegistro: number, 
        tipoColumna: 'Supervisor' | 'Especialista', 
        valorActual: number | null
    ) => Promise<void>;
}

type Option = {
  value: string;
  label: string;
};

type FilterSelectProps = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
};

const FilterSelect = ({
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
}: FilterSelectProps) => (
  <div>
    <label style={{ ...styles.label, fontSize: '11px', marginBottom: '4px', display: 'block' }}>{label}</label>
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      style={{
        ...styles.selects,
        width: '100%',
        padding: '8px 12px',
        borderRadius: '8px',
        border: '1px solid #CBD5E1',
        backgroundColor: disabled ? '#F8FAFC' : '#FFFFFF',
        color: disabled ? '#94A3B8' : '#334155',
        opacity: disabled ? 0.6 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);

export const UserGalleryScreen = ({
    records, isLoading, selectedRecordId, onSelectRecord, onDelete, onEdit, actualizarEstado
}: Props) => {

  const flow = useReportFlow();
  const isSupervisor = flow.sessionUser?.app_metadata?.es_supervisor === true;
  const isEspecialista = flow.sessionUser?.app_metadata?.es_especialista === true;
  const isVisualizador = flow.sessionUser?.app_metadata?.es_visualizador === true;
  const { gallery } = flow;
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [isDownloadingFolder, setIsDownloadingFolder] = useState(false);

  const filteredRecords = useMemo(() => {
    if (!records) return [];
    const normalize = (text: string | null | undefined) => (text || "").trim().toLowerCase();

    return records.filter(rec => {
        const proyectoStr = rec.nombre_proyecto || (rec.bucket ? rec.bucket.replace(/_/g, ' ').toUpperCase() : null);
        if (gallery.selectedProjectName && normalize(proyectoStr) !== normalize(gallery.selectedProjectName)) return false;
        
        if (gallery.selectedItem && normalize(rec.nombre_item) !== normalize(gallery.selectedItem)) return false;

        if (gallery.selectedStructure && normalize(rec.nombre_detalle) !== normalize(gallery.selectedStructure)) return false;
        
        if (gallery.selectedFrontName && normalize(rec.nombre_frente) !== normalize(gallery.selectedFrontName)) return false;
        
        if (gallery.selectedLocalityName && normalize(rec.nombre_localidad) !== normalize(gallery.selectedLocalityName)) return false;

        if (gallery.selectedGroup && normalize(rec.nombre_grupo) !== normalize(gallery.selectedGroup)) return false;

        if (gallery.selectedActivityName && normalize(rec.nombre_actividad) !== normalize(gallery.selectedActivityName)) return false;
        
        if (gallery.dniFilter) {
          const isRegistro = isRegistroUsuarios({
            Nombre_Actividad: rec.nombre_actividad,
            Grupo: rec.nombre_grupo,
          });
          if (!isRegistro || !normalize(rec.DNI).includes(normalize(gallery.dniFilter))) {
            return false;
          }
        }

        return true;
    });
    }, [
        records, 
        gallery.selectedProjectName,
        gallery.selectedItem,
        gallery.selectedStructure, 
        gallery.selectedFrontName,
        gallery.selectedLocalityName,
        gallery.selectedGroup,
        gallery.selectedActivityName,
        gallery.dniFilter
    ]);
  
    useEffect(() => {
        setCurrentPage(1);
    }, [filteredRecords.length, itemsPerPage]);

    const totalPages = Math.max(1, Math.ceil(filteredRecords.length / itemsPerPage));
    const validCurrentPage = Math.min(currentPage, totalPages);

    const paginatedRecords = useMemo(() => {
        const start = (validCurrentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        return filteredRecords.slice(start, end);
    }, [filteredRecords, validCurrentPage, itemsPerPage]);

    const projectOptions = gallery.projects.map((project) => ({
        value: String(project.id),
        label: project.name,
    }));
    const itemOptions = gallery.items.map((item) => ({ value: item, label: item }));
    
    const frontOptions = gallery.fronts.map((front) => ({
        value: String(front.id || front.name),
        label: front.name,
    }));
    
    const localityOptions = gallery.localities.map((locality) => ({
        value: String(locality.id || locality.name),
        label: locality.name,
    }));
    
    const structureOptions = gallery.structures.map((structure) => ({
        value: structure,
        label: structure,
    }));
    
    const groupOptions = gallery.groups.map((group) => ({ value: group, label: group }));
    
    const activityOptions = gallery.activities.map((activity) => ({
        value: String(activity.id || activity.name),
        label: activity.name,
    }));

  const buildCombinedLabel = (...values: (string | null | undefined)[]) => {
    const filteredValues = values.map((value) => value?.trim()).filter(Boolean);
    return filteredValues.length > 0 ? filteredValues.join(" - ") : "Sin información";
  };

  const getPrimaryRecordLabel = (record: UserRecord) => buildCombinedLabel(record.nombre_grupo, record.nombre_detalle);
  const getActivityDetailLabel = (record: UserRecord) => buildCombinedLabel(record.nombre_actividad, record.nombre_detalle);
  const getVerificado = (numero: number | null) => {
    if (numero === 1) return "Verificado";
    if (numero === 0) return "No verificado";
    
    return "Sin verificar";
    };

  const handleToggleVerificacion = async (
    idRegistro: number, 
    tipo: 'Supervisor' | 'Especialista', 
    valorActual: number | null
  ) => {
    try {
      await actualizarEstado(idRegistro, tipo, valorActual);
      alert(`Estado de ${tipo} actualizado correctamente`); 
    } catch (error) {
      alert("Hubo un error al actualizar el estado");
    }
  };
  useEffect(() => {
    console.info("[records] UserGalleryScreen render", {
      isLoading,
      renderedCount: filteredRecords.length,
      selectedRecordId,
    });
  }, [isLoading, filteredRecords.length, selectedRecordId]);

  const renderDetail = () => {
    const rec = filteredRecords.find(r => r.id_registro === selectedRecordId);
    if (!rec) return null;

    const isRegistro = isRegistroUsuarios({
      Grupo: rec.nombre_grupo,
      Nombre_Actividad: rec.nombre_actividad,
    });
    const proyectoStr = rec.nombre_proyecto || (rec.bucket ? rec.bucket.replace(/_/g, ' ').toUpperCase() : "GENERAL");
    const primaryLabel = getPrimaryRecordLabel(rec);
    const activityDetailLabel = getActivityDetailLabel(rec);
    const imageCount = rec.total_imagenes || 0;

    return (
        <div style={styles.detailOverlay}>
            <div style={styles.detailHeader}>
                <div style={{flex: 1}}>
                    <span style={{fontSize:'11px', color:'#64748B', textTransform:'uppercase', display:'block', fontWeight:'700'}}>
                        REGISTRO SELECCIONADO
                    </span>
                    <h3 style={{margin:0, fontSize:'16px', color:'#0F172A', fontWeight:'700', lineHeight:'1.2'}}>
                        {primaryLabel}
                    </h3>
                    {rec.nombre_actividad && (
                        <div style={{ marginTop: '4px', fontSize: '12px', color: '#64748B' }}>
                            {rec.nombre_actividad}
                        </div>
                    )}
                </div>
                <button onClick={() => onSelectRecord(null)} style={styles.backArrowBtn}>
                    {"<-"}
                </button>
            </div>

            <div style={styles.detailContent}>
                <div style={{
                    backgroundColor:'#F1F5F9', border: '1px solid #E2E8F0', borderRadius:'8px',
                    marginBottom:'24px', display:'flex', justifyContent:'center', alignItems: 'center',
                    minHeight:'250px', padding: '10px', position: 'relative'
                }}>
                    {imageCount > 1 && (
                        <div style={{
                            position: 'absolute',
                            top: '12px',
                            right: '12px',
                            backgroundColor: 'rgba(15, 23, 42, 0.82)',
                            color: '#FFFFFF',
                            borderRadius: '999px',
                            padding: '4px 8px',
                            fontSize: '11px',
                            fontWeight: '700'
                        }}>
                            {imageCount}
                        </div>
                    )}
                    {rec.url_foto ? (
                        <img src={rec.url_foto} style={{maxWidth:'100%', maxHeight:'50vh', objectFit:'contain', borderRadius: '4px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'}} alt="Evidencia" />
                    ) : (
                        <div style={{color:'#94A3B8', fontWeight:'600'}}>
                            SIN IMAGEN DISPONIBLE</div>
                    )}
                </div>
                    <div style={{
                        ...styles.card, 
                        padding: '20px', 
                        boxShadow: 'none', 
                        border: '1px solid #E2E8F0',
                        height: 'auto',             
                        minHeight: 'min-content',   
                        display: 'flex',
                        flexDirection: 'column',
                        flexShrink: 0
                    }}>                    
                    <h4 style={{...styles.heading, fontSize: '14px', borderBottom: '1px solid #F1F5F9'}}>
                        DATOS DEL REPORTE
                    </h4>

                    <div style={{display:'grid', gap:'16px'}}>
                        <div>
                            <label style={styles.label}>PROYECTO</label>
                            <div style={styles.text}>{proyectoStr}</div>
                        </div>

                        <div>
                            <label style={styles.label}>Enlace</label>
                            <div style={styles.text}>{rec.url_foto}</div>
                        </div>

                        <div>
                            <label style={styles.label}>Dueño</label>
                            <div style={styles.text}>{rec.correo}</div>
                        </div>

                        {isRegistro && (
                            <>
                                <div>
                                    <label style={styles.label}>Nombre</label>
                                    <div style={styles.text}>{rec.Nombre || "---"}</div>
                                </div>

                                <div>
                                    <label style={styles.label}>DNI</label>
                                    <div style={styles.text}>{rec.DNI || "---"}</div>
                                </div>
                            </>
                        )}

                        <div>
                            <label style={styles.label}>FRENTE</label>
                            <div style={styles.text}>{rec.nombre_frente || "---"}</div>
                        </div>

                        <div>
                            <label style={styles.label}>LOCALIDAD</label>
                            <div style={styles.text}>{rec.nombre_localidad || "---"}</div>
                        </div>

                        <div>
                            <label style={styles.label}>Sección</label>
                            <div style={styles.text}>{rec.nombre_item || "---"}</div>
                        </div>

                        <div>
                            <label style={styles.label}>GRUPO</label>
                            <div style={styles.text}>{rec.nombre_grupo || "---"}</div>
                        </div>

                        <div>
                            <label style={styles.label}>ACTIVIDAD / Especialidad</label>
                            <div style={styles.text}>{activityDetailLabel}</div>
                        </div>

                        <div>
                            <label style={styles.label}>COORDENADAS</label>
                            <div style={styles.monoText}>
                                {rec.latitud ? `${rec.latitud.toFixed(6)}, ${rec.longitud?.toFixed(6)}` : "NO REGISTRADAS"}
                            </div>
                        </div>

                        <div>
                            <label style={styles.label}>OBSERVACIONES</label>
                            <div style={{
                                ...styles.text, backgroundColor: '#F8FAFC', padding: '10px',
                                borderRadius: '4px', border: '1px solid #F1F5F9',
                                color: rec.comentario ? '#334155' : '#94A3B8',
                                fontStyle: rec.comentario ? 'normal' : 'italic'
                            }}>
                                {rec.comentario || "Sin observaciones."}
                            </div>
                        </div>
                        <div>
                            <label style={styles.label}>Supervisor</label>
                            <div style={styles.text}>{getVerificado(rec.supervisor)}</div>
                            {isSupervisor && (
                                <button 
                                    onClick={() => handleToggleVerificacion(rec.id_registro, 'Supervisor', rec.supervisor)}
                                    style={{
                                        ...styles.btnSecondary,
                                        margin: 0,
                                        height: '48px',
                                        width: '100%',
                                        backgroundColor: rec.supervisor === 1 ? '#EF4444' : '#3B82F6', // Rojo si ya está verificado, Azul
                                    }}
                                >
                                    {rec.supervisor === 1 ? 'Anular Verificación' : 'Verificar como Supervisor'}
                                </button>
                            )}
                        </div>
                        <div>
                            <label style={styles.label}>Especialista</label>
                            <div style={styles.text}>{getVerificado(rec.especialista)}</div>
                            {isEspecialista && (
                                <button 
                                    onClick={() => handleToggleVerificacion(rec.id_registro, 'Especialista', rec.especialista)} 
                                    style={{
                                        ...styles.btnSecondary,
                                        margin: 0,
                                        height: '48px',
                                        width: '100%',
                                        backgroundColor: rec.especialista === 1 ? '#EF4444' : '#3B82F6', // Rojo si ya está verificado, Azul
                                    }}
                                >
                                    {rec.especialista === 1 ? 'Anular Verificación' : 'Verificar como Especialista'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
                <div style={{
                    display: 'flex',
                    gap: '16px',
                    marginTop: '24px',
                }}>
                    <button onClick={() => onDelete(rec)} style={{ ...styles.btnDanger, margin: 0, flex: 1, height: '48px' }}>
                        ELIMINAR
                    </button>
                    <button onClick={onEdit} style={{ ...styles.btnSecondary, margin: 0, flex: 1, height: '48px' }}>
                        EDITAR
                    </button>
                </div>
            </div>
        </div>
    );
  };

  const getFolderLevel = () => {
    if (!gallery.selectedProjectId) return { level: 'Proyecto', items: projectOptions, onSelect: (val: string) => gallery.setSelectedProjectId(Number(val)) };
    if (!gallery.selectedItem) return { level: 'Sección', items: itemOptions, onSelect: (val: string) => gallery.setSelectedItem(val) };
    if (!gallery.selectedStructure) return { level: 'Especialidad', items: structureOptions, onSelect: (val: string) => gallery.setSelectedStructure(val) };
    if (!gallery.selectedGroup) return { level: 'Grupo', items: groupOptions, onSelect: (val: string) => gallery.setSelectedGroup(val) };
    if (!gallery.selectedActivityId) return { level: 'Actividad', items: activityOptions, onSelect: (val: string) => gallery.setSelectedActivityId(Number(val)) };
    return null;
  };

  const currentFolderLevel = getFolderLevel();

  const sanitizeName = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();

  const getCurrentFolderPath = () => {
    const parts = [];
    if (gallery.selectedProjectId) parts.push(sanitizeName(gallery.selectedProjectName || "General"));
    if (gallery.selectedItem) parts.push(sanitizeName(gallery.selectedItem));
    if (gallery.selectedStructure) parts.push(sanitizeName(gallery.selectedStructure));
    if (gallery.selectedGroup) parts.push(sanitizeName(gallery.selectedGroup));
    if (gallery.selectedActivityId) parts.push(sanitizeName(gallery.selectedActivityName || "Sin_Actividad"));
    return parts.join("/");
  };

  const handleDownloadFolder = async () => {
    const folderPath = getCurrentFolderPath();
    if (!folderPath) {
      alert("Seleccione una carpeta para descargar.");
      return;
    }

    setIsDownloadingFolder(true);
    try {
      const { data, error } = await supabase.functions.invoke('download-folder-zip', {
        body: { bucket: 'user-assets', folderPath }
      });

      if (error) throw error;

      const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/zip' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${folderPath.split('/').pop() || 'carpeta'}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error("Error al descargar la carpeta:", err);
      alert("Error al descargar la carpeta. Puede que esté vacía o haya ocurrido un problema.");
    } finally {
      setIsDownloadingFolder(false);
    }
  };

  const handleDownloadRecord = async (record: UserRecord) => {
    try {
      const { data, error } = await supabase
        .from('Registro_Imagenes')
        .select('Nombre_Archivo, URL_Archivo')
        .eq('ID_Registro', record.id_registro);

      if (error) throw error;

      if (!data || data.length === 0) {
        alert('Este registro no tiene archivos adjuntos.');
        return;
      }

      const zip = new JSZip();
      let hasFiles = false;

      for (const img of data) {
        if (!img.URL_Archivo) continue;
        
        try {
          const response = await fetch(img.URL_Archivo);
          const blob = await response.blob();
          
          zip.file(img.Nombre_Archivo || `archivo_${Date.now()}.jpg`, blob);
          hasFiles = true;
        } catch (fetchErr) {
          console.error("Error fetching file:", fetchErr);
        }
      }

      if (hasFiles) {
        const content = await zip.generateAsync({ type: 'blob' });
        const blobUrl = window.URL.createObjectURL(content);
        
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = blobUrl;
        a.download = `registro_${record.id_registro}.zip`;
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
          window.URL.revokeObjectURL(blobUrl);
          document.body.removeChild(a);
        }, 1000);
      } else {
        alert("No se pudieron descargar los archivos.");
      }
    } catch (err) {
      console.error("Error al descargar los archivos:", err);
      alert("Ocurrió un error al intentar descargar los archivos del registro.");
    }
  };

  const breadcrumbParts = [];
  if (gallery.selectedProjectId) breadcrumbParts.push({ name: gallery.selectedProjectName || 'Proyecto', onClick: () => {
    gallery.setSelectedItem(null);
    gallery.setSelectedStructure(null);
    gallery.setSelectedGroup(null);
    gallery.setSelectedActivityId(null);
  }});
  if (gallery.selectedItem) breadcrumbParts.push({ name: gallery.selectedItem, onClick: () => {
    gallery.setSelectedStructure(null);
    gallery.setSelectedGroup(null);
    gallery.setSelectedActivityId(null);
  }});
  if (gallery.selectedStructure) breadcrumbParts.push({ name: gallery.selectedStructure, onClick: () => {
    gallery.setSelectedGroup(null);
    gallery.setSelectedActivityId(null);
  }});
  if (gallery.selectedGroup) breadcrumbParts.push({ name: gallery.selectedGroup, onClick: () => {
    gallery.setSelectedActivityId(null);
  }});
  if (gallery.selectedActivityId) breadcrumbParts.push({ name: gallery.selectedActivityName || 'Actividad', onClick: undefined });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: '24px' }}>
        <div style={{ ...styles.card, maxHeight: 'none', minHeight: 'min-content', overflow: 'visible', padding: '16px' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                <h2 style={styles.heading}>Explorador de Registros</h2>
                <span style={{ fontSize: '14px', color: '#64748B', fontWeight: '500' }}>Registros descargados: {records?.length || 0}</span>
            </div>

            <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: "12px",
                marginBottom: "16px",
                padding: "16px",
                backgroundColor: "#F8FAFC",
                borderRadius: "12px",
                border: "1px solid #E2E8F0"
            }}>
                <FilterSelect label="Localidad" value={gallery.selectedLocalityId ? String(gallery.selectedLocalityId) : ""} options={localityOptions} onChange={(value) => gallery.setSelectedLocalityId(value ? Number(value) : null)} placeholder="Todas las localidades" />
                <FilterSelect label="Frente" value={gallery.selectedFrontId ? String(gallery.selectedFrontId) : ""} options={frontOptions} onChange={(value) => gallery.setSelectedFrontId(value ? Number(value) : null)} placeholder="Todos los frentes" />
                <div>
                    <label style={{ ...styles.label, fontSize: '11px', marginBottom: '4px', display: 'block' }}>DNI (Reg. Usuarios)</label>
                    <input type="text" value={gallery.dniFilter} onChange={(e) => gallery.setDniFilter(e.target.value)} placeholder="Buscar por DNI..." style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#334155', fontSize: '14px', boxSizing: 'border-box' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                    <button type="button" onClick={gallery.clearFilters} style={{ ...styles.btnSecondary, margin: 0, width: '100%', height: '38px', fontSize: '12px' }}>Limpiar filtros</button>
                </div>
            </div>

            {breadcrumbParts.length > 0 && (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #E2E8F0', marginBottom: '8px' }}>
                    {breadcrumbParts.map((part, index) => (
                      <React.Fragment key={index}>
                        <span onClick={part.onClick} style={{ fontSize: '14px', fontWeight: part.onClick ? '700' : '500', color: part.onClick ? '#004080' : '#475569', cursor: part.onClick ? 'pointer' : 'default', textDecoration: 'none' }}>
                          {part.name}
                        </span>
                        {index < breadcrumbParts.length - 1 && <span style={{ color: '#94A3B8' }}>/</span>}
                      </React.Fragment>
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 16px', marginBottom: '16px' }}>
                    <button 
                        onClick={handleDownloadFolder}
                        disabled={isDownloadingFolder}
                        style={{ 
                            ...styles.btnPrimary, 
                            margin: 0, 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '8px', 
                            fontSize: '13px', 
                            padding: '8px 16px',
                            backgroundColor: isDownloadingFolder ? '#94A3B8' : styles.btnPrimary.backgroundColor,
                            border: 'none',
                            color: '#FFFFFF'
                        }}
                    >
                        {isDownloadingFolder ? (
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ animation: 'spin 1s linear infinite' }}>
                                <path d="M12 2V6C12 6.55228 12.4477 7 13 7H17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                        ) : (
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M19 9H15V3H9V9H5L12 16L19 9ZM5 18V20H19V18H5Z" fill="currentColor"/>
                            </svg>
                        )}
                        {isDownloadingFolder ? 'Descargando...' : 'Descargar carpeta'}
                    </button>
                  </div>
                </>
            )}

            {selectedRecordId && renderDetail()}

            <div style={{ display: 'flex', flexDirection: 'column' }}>
                {isLoading ? (
                    <div style={{padding:'40px', textAlign:'center', color:'#64748B'}}>Cargando...</div>
                ) : (
                    <>
                        {currentFolderLevel && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {currentFolderLevel.items.length === 0 ? (
                               <div style={{padding:'40px', textAlign:'center', color:'#64748B', fontStyle:'italic'}}>Carpeta vacía.</div>
                            ) : (
                               currentFolderLevel.items.map(item => (
                                <div key={item.value} onClick={() => currentFolderLevel.onSelect(item.value)} style={{ ...styles.listItem, padding: '12px 16px', borderRadius: '8px', marginBottom: '4px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="#94A3B8" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M10 4H4C2.9 4 2.01 4.9 2.01 6L2 18C2 19.1 2.9 20 4 20H20C21.1 20 22 19.1 22 18V8C22 6.9 21.1 6 20 6H12L10 4Z"/>
                                    </svg>
                                    <span style={{fontWeight: '600', color: '#334155', fontSize: '14px'}}>{item.label}</span>
                                  </div>
                                </div>
                               ))
                            )}
                          </div>
                        )}

                        {!currentFolderLevel && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
                                <span style={{fontSize:'12px', color:'#64748B', fontWeight:'600'}}>{filteredRecords?.length || 0} ARCHIVOS</span>
                            </div>
                            {records?.length === 0 ? (
                                <div style={{padding:'40px', textAlign:'center', color:'#64748B', fontStyle:'italic'}}>No se han encontrado archivos.</div>
                            ) : (
                                <>
                                  {paginatedRecords.map(rec => {
                                      const primaryLabel = getPrimaryRecordLabel(rec);
                                      return (
                                        <div key={rec.id_registro} style={{ ...styles.listItem, padding: '8px 16px', borderRadius: '8px', marginBottom: '4px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="#94A3B8" xmlns="http://www.w3.org/2000/svg" style={{flexShrink: 0}}>
                                                    <path d="M14 2H6C4.9 2 4.01 2.9 4.01 4L4 20C4 21.1 4.89 22 5.99 22H18C19.1 22 20 21.1 20 20V8L14 2ZM18 20H6V4H13V9H18V20Z"/>
                                                </svg>
                                                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                                                    <span style={{ fontWeight: '600', color: '#334155', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{primaryLabel}</span>
                                                    <span style={{ fontSize: '12px', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rec.nombre_actividad || "Registro"}</span>
                                                </div>
                                            </div>
                                            <div style={{ position: 'relative' }}>
                                                <button onClick={(e) => { e.stopPropagation(); setActiveMenuId(activeMenuId === rec.id_registro ? null : rec.id_registro); }} style={{ background: 'none', border: 'none', padding: '8px', cursor: 'pointer', color: '#64748B', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 8C13.1 8 14 7.1 14 6C14 4.9 13.1 4 12 4C10.9 4 10 4.9 10 6C10 7.1 10.9 8 12 8ZM12 10C10.9 10 10 10.9 10 12C10 13.1 10.9 14 12 14C13.1 14 14 13.1 14 12C14 10.9 13.1 10 12 10ZM12 16C10.9 16 10 16.9 10 18C10 19.1 10.9 20 12 20C13.1 20 14 19.1 14 18C14 16.9 13.1 16 12 16Z"/></svg>
                                                </button>
                                                {activeMenuId === rec.id_registro && (
                                                    <>
                                                        <div onClick={(e) => { e.stopPropagation(); setActiveMenuId(null); }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 }}></div>
                                                        <div style={{ position: 'absolute', right: 0, top: '100%', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)', zIndex: 20, minWidth: '150px', overflow: 'hidden' }}>
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); handleDownloadRecord(rec); setActiveMenuId(null); }} 
                                                                style={{ width: '100%', padding: '12px 16px', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px solid #F1F5F9', cursor: 'pointer', fontSize: '14px', color: '#334155' }}
                                                            >
                                                                Descargar
                                                            </button>
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); onSelectRecord(rec.id_registro); setActiveMenuId(null); }} 
                                                                style={{ width: '100%', padding: '12px 16px', textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', color: '#334155' }}
                                                            >
                                                                Ver detalles
                                                            </button>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                      );
                                  })}
                                </>
                            )}
                          </div>
                        )}

                        {!currentFolderLevel && filteredRecords.length > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #E2E8F0', flexWrap: 'wrap', gap: '12px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <label style={{ fontSize: '12px', color: '#64748B', fontWeight: '600' }}>Mostrar:</label>
                                    <select value={itemsPerPage} onChange={(e) => setItemsPerPage(Number(e.target.value))} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px', color: '#334155', backgroundColor: '#FFFFFF', cursor: 'pointer' }}>
                                        <option value={20}>20</option>
                                        <option value={50}>50</option>
                                        <option value={100}>100</option>
                                        <option value={filteredRecords.length}>Todos</option>
                                    </select>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <span style={{ fontSize: '12px', color: '#64748B', fontWeight: '600' }}>Página {validCurrentPage} de {totalPages}</span>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={validCurrentPage === 1} style={{ ...styles.btnSecondary, margin: 0, width: '100%', height: '38px', fontSize: '12px' }}>Anterior</button>
                                        <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={validCurrentPage === totalPages} style={{ ...styles.btnSecondary, margin: 0, width: '100%', height: '38px', fontSize: '12px' }}>Siguiente</button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};
