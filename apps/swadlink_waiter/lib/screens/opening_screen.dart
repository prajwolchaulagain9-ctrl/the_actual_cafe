import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:swadlink_ui/swadlink_ui.dart';
import 'package:swadlink_core/swadlink_core.dart';
import '../providers.dart';

class OpeningScreen extends ConsumerStatefulWidget { const OpeningScreen({super.key}); @override ConsumerState<OpeningScreen> createState()=>_OpeningState(); }
class _OpeningState extends ConsumerState<OpeningScreen> with SingleTickerProviderStateMixin {
  late final AnimationController controller; Timer? timer;
  @override void initState(){super.initState();controller=AnimationController(vsync:this,duration:const Duration(milliseconds:700))..forward();WidgetsBinding.instance.addPostFrameCallback((_)async{final prefs=ref.read(sharedPreferencesProvider);final seen=prefs.getInt('introMajor')==1;final reduced=MediaQuery.disableAnimationsOf(context);final delay=reduced?const Duration(milliseconds:120):seen?const Duration(milliseconds:650):const Duration(seconds:3);await prefs.setInt('introMajor',1);String destination='/login';if(ref.read(authStateProvider)){destination='/pos';try{final alerts=await ref.read(notificationServiceProvider).list(unreadOnly:true);final orders=await ref.read(orderServiceProvider).list(limit:100);if(alerts.any((a)=>a.needsAcknowledgement)||orders.any((o)=>o.status==OrderStatus.ready))destination='/home';}catch(_){destination='/pos';}}timer=Timer(delay,(){if(mounted)context.go(destination);});});}
  @override void dispose(){timer?.cancel();controller.dispose();super.dispose();}
  @override Widget build(BuildContext context)=>Scaffold(body:FadeTransition(opacity:CurvedAnimation(parent:controller,curve:Curves.easeOut),child:Center(child:Column(mainAxisSize:MainAxisSize.min,children:[const SwadBrandLogo(size:SwadLogoSize.lg,subtitle:'Waiter'),const SizedBox(height:24),Text('Service starts here',style:Theme.of(context).textTheme.titleMedium)]))));
}
