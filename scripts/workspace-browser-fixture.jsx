import React,{useEffect} from 'react';
import useDashboardHeroGeometry from '../src/features/hue-editorial/useDashboardHeroGeometry.js';
import {installMorphingHeroes} from '../src/features/hue-editorial/morphingHeroRuntime.mjs';
import '../src/features/hue-editorial/dashboard-hero-geometry.css';
import '../src/features/hue-editorial/morphing-hero.css';
import {createRoot} from 'react-dom/client';
import Footer from '../src/components/Footer.jsx';
import WorkspaceStudio from '../src/features/workspace/WorkspaceStudio.jsx';
import {readAll,listDriveProfiles,rememberDriveProfile,rememberedDriveProfile,scopeFor,separateDriveScope,commitRecords,updateDocumentSelection,claimDriveBinding,finalizeDocumentUpload,mergeLocalSnapshot,resolveConflict,forgetRecord} from '../src/features/workspace/core.js';
import {readOfficeFields,patchOfficeCopy} from '../src/features/workspace/officeCopy.js';
import JSZip from 'jszip';
const root=createRoot(document.getElementById('workspace-fixture'));
function Shell({id}){
 useDashboardHeroGeometry();
 useEffect(()=>installMorphingHeroes(),[]);
 return <div id="root"><div className="app-shell" data-route="workspace"><div className="bes-top-chrome" style={{height:64}}/><main id="bes-main-content"><div className="bqa-content-safe-frame"><WorkspaceStudio key={id} currentUser={{id,approved:true,role:'admin'}} language="vi"/></div></main><Footer language="vi" interactive routeKey="workspace:root"/></div></div>;
}
const render=id=>root.render(<Shell id={id}/>);
window.workspaceFixture={render,readAll,listDriveProfiles,rememberDriveProfile,rememberedDriveProfile,scopeFor,separateDriveScope,commitRecords,updateDocumentSelection,claimDriveBinding,finalizeDocumentUpload,mergeLocalSnapshot,resolveConflict,forgetRecord,readOfficeFields,patchOfficeCopy,JSZip};
render('browser-test-a');
