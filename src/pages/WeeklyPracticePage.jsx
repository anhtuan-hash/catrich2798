import React from 'react';
import {Manager} from '../components/WeeklyDailyStudio.jsx';
import {isDepartmentLeaderRole} from '../utils/roles.js';
export default function WeeklyPracticePage({currentUser}){
 if(!isDepartmentLeaderRole(currentUser?.role))return null;
return <Manager embedded currentUser={currentUser} close={()=>{window.location.hash='#/home';}}/>;
}
