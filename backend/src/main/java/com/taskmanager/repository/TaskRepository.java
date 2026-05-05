package com.taskmanager.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.taskmanager.entity.Task;
import com.taskmanager.entity.User;

public interface TaskRepository extends JpaRepository<Task, Long> {

    List<Task> findByAssignedTo(User user);
    
    List<Task> findByAssignedToId(Long userId);
    
    List<Task> findByAssignedToEmail(String email);
    
    List<Task> findByDueDateBefore(LocalDate date);
}